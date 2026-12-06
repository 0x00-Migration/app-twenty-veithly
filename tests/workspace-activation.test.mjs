import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeWorkspaceActivation } from '../src/dopame/workspace-activation.mjs';
import { localRequestBudget, NORMAL_REQUEST_MS, WORKSPACE_REQUEST_MS } from '../src/request-budget.mjs';
const id = '00000000-0000-4000-8000-000000000001';
const active = { id, displayName: 'Synthetic workspace', activationStatus: 'ACTIVE' };
const options = { workspaceId: id, displayName: active.displayName, timeoutMs: 1000, pollMs: 1, progressMs: 5 };

test('only labelled private GraphQL initialization receives the bounded longer request budget', () => {
  const req = { method: 'POST', url: '/graphql', headers: { 'x-dopame-long-operation': 'workspace-activation' } };
  assert.equal(localRequestBudget(req), WORKSPACE_REQUEST_MS);
  assert.equal(WORKSPACE_REQUEST_MS, 300000);
  for (const other of [{ ...req, method: 'GET' }, { ...req, url: '/metadata' }, { ...req, headers: {} },
    { ...req, headers: { 'x-dopame-long-operation': ['workspace-activation'] } }]) assert.equal(localRequestBudget(other), NORMAL_REQUEST_MS);
});
test('activation submits once and never accepts pending state as readiness', async () => {
  let writes = 0, reads = 0;
  const phases = [];
  const result = await completeWorkspaceActivation({ ...options,
    activate: async () => { writes++; return { data: { activationStatus: 'PENDING_CREATION' } }; },
    readWorkspace: async () => ++reads < 3 ? { ...active, activationStatus: 'ONGOING_CREATION' } : active,
    onProgress: value => phases.push(value.phase) });
  assert.equal(writes, 1); assert.equal(reads, 3);
  assert.deepEqual(result.workspace, active); assert.equal(result.recoveredLostResponse, false);
  assert.equal(phases.at(-1), 'confirmed');
});
test('a lost activation response and transient read failure recover only by real readback', async () => {
  let writes = 0, reads = 0;
  const result = await completeWorkspaceActivation({ ...options,
    activate: async () => { writes++; throw new TypeError('Synthetic lost response'); },
    readWorkspace: async () => { if (++reads === 1) throw new TypeError('Synthetic read interruption'); return active; } });
  assert.equal(writes, 1); assert.equal(reads, 2); assert.equal(result.recoveredLostResponse, true);
});
test('wrong workspace or existing active name conflict cannot confirm or overwrite anything', async () => {
  for (const [workspace, code] of [[{ ...active, id: '00000000-0000-4000-8000-000000000002' }, 'WORKSPACE_CHANGED'],
    [{ ...active, displayName: 'Another name' }, 'WORKSPACE_NAME_CONFLICT']]) {
    await assert.rejects(() => completeWorkspaceActivation({ ...options, activate: async () => {}, readWorkspace: async () => workspace }), error => error.code === code);
  }
});
test('authentication and authorization refusals stay failures, without read or mutation retries', async () => {
  for (const code of ['FORBIDDEN', 'UNAUTHENTICATED']) {
    let writes = 0, reads = 0;
    const refused = Object.assign(new Error(code), { graphQLErrors: [{ extensions: { code } }] });
    await assert.rejects(() => completeWorkspaceActivation({ ...options,
      activate: async () => { writes++; throw refused; }, readWorkspace: async () => { reads++; return active; } }), error => error === refused);
    assert.equal(writes, 1); assert.equal(reads, 0);
  }
});
test('explicit recheck never activates, and deadline bounds even an unresponsive read', async () => {
  let writes = 0, observedSignal;
  await completeWorkspaceActivation({ ...options, verifyOnly: true, activate: () => { writes++; }, readWorkspace: async () => active });
  assert.equal(writes, 0);
  await assert.rejects(() => completeWorkspaceActivation({ ...options, verifyOnly: true, timeoutMs: 20,
    readWorkspace: signal => { observedSignal = signal; return new Promise(() => {}); } }), error => error.code === 'WORKSPACE_ACTIVATION_UNCONFIRMED');
  assert.equal(observedSignal.aborted, true);
});
test('caller cancellation and invalid waits never grant success or cause another write', async () => {
  const controller = new AbortController(); controller.abort(new Error('Synthetic window closed'));
  let writes = 0;
  await assert.rejects(() => completeWorkspaceActivation({ ...options, signal: controller.signal,
    activate: async () => { writes++; }, readWorkspace: async () => active }), /Synthetic window closed/);
  assert.equal(writes, 0);
  for (const timeoutMs of [0, -1, Infinity, 600001]) await assert.rejects(() => completeWorkspaceActivation({ ...options, timeoutMs, activate: async () => {}, readWorkspace: async () => active }), RangeError);
});
