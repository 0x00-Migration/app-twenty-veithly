import { useApolloClient } from '@apollo/client';
import { getOperationAST, parse } from 'graphql';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRecoilValue, useSetRecoilState } from 'recoil';
import { v4 } from 'uuid';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { tokenPairState } from '@/auth/states/tokenPairState';
import { ApolloMetadataClientContext } from '@/object-metadata/contexts/ApolloClientMetadataContext';
import { Modal } from '@/ui/layout/modal/components/Modal';
import { createActionHandlers, STAGES } from './actions.mjs';
import { compareSnapshots, createFollowupTask, DEFAULT_WEIGHTS, followups, forecast,
  loadEssentials, money, relationshipAudit, validateWeights } from './insights.mjs';
import definitions from './action-specs.json';

type Row = Record<string, any>;
type Snapshot = { workspace: { id: string; name: string }; capturedAt: string; scope: string;
  objects: { company: Row[]; person: Row[]; opportunity: Row[] }; omittedFields: Record<string, Row[]> };
type FileHandle = { getFile(): Promise<File>; createWritable(): Promise<{
  write(text: string): Promise<void>; close(): Promise<void>; abort(): Promise<void> }> };
const pickers = window as unknown as {
  showSaveFilePicker?: (options: object) => Promise<FileHandle>;
  showOpenFilePicker?: (options: object) => Promise<FileHandle[]>;
};
const MAX_SNAPSHOT_BYTES = 20 * 1024 * 1024;

async function saveJson(name: string, value: unknown) {
  if (!pickers.showSaveFilePicker) throw new Error('The system save-file picker is unavailable in this session.');
  const body = JSON.stringify(value, null, 2);
  if (new TextEncoder().encode(body).length > MAX_SNAPSHOT_BYTES) throw new Error('Snapshot exceeds the 20 MiB local-file limit.');
  const handle = await pickers.showSaveFilePicker({ suggestedName: name,
    types: [{ description: 'JSON report', accept: { 'application/json': ['.json'] } }] });
  const writable = await handle.createWritable();
  try { await writable.write(body); await writable.close(); }
  catch (error) { await writable.abort().catch(() => {}); throw error; }
}

export const DopameTools = () => {
  const workspace = useRecoilValue(currentWorkspaceState);
  const tokenPair = useRecoilValue(tokenPairState);
  const setWorkspace = useSetRecoilState(currentWorkspaceState);
  const core = useApolloClient();
  const metadata = useContext(ApolloMetadataClientContext);
  const current = useRef({ workspace, tokenPair, core, metadata });
  current.current = { workspace, tokenPair, core, metadata };
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('Snapshot');
  const [data, setData] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Load current workspace data to begin.');
  const [failed, setFailed] = useState(false);
  const [actionsReady, setActionsReady] = useState(false);
  const [weights, setWeights] = useState<Record<string, number>>({ ...DEFAULT_WEIGHTS });
  const [days, setDays] = useState(14);
  const [changes, setChanges] = useState<Row[] | null>(null);
  const pending = useRef<AbortController | null>(null);

  function getSession() {
    const state = current.current;
    const id = state.workspace?.id;
    if (!id || !state.tokenPair?.accessToken?.token) return null;
    return { workspaceId: id, graphql: async (query: string, variables = {}, endpoint = '/graphql', signal?: AbortSignal) => {
      const latest = current.current;
      if (latest.workspace?.id !== id || !latest.tokenPair) throw Object.assign(new Error('The active workspace changed.'), { code: 'WORKSPACE_CHANGED' });
      const client = endpoint === '/metadata' ? latest.metadata : latest.core;
      if (!client) throw new Error('The authenticated CRM client is not ready.');
      const document = parse(query);
      const context = { fetchOptions: { signal }, headers: { 'x-dopame-workspace-id': id } };
      const result = getOperationAST(document)?.operation === 'mutation'
        ? await client.mutate({ mutation: document, variables, context })
        : await client.query({ query: document, variables, context, fetchPolicy: 'network-only' });
      if (!result.data || result.errors?.length) throw new Error(result.errors?.[0]?.message ?? 'CRM returned no data.');
      return result.data;
    } };
  }
  const handlers = useMemo(() => createActionHandlers(getSession), []);
  async function refreshViews() {
    const session = getSession();
    if (!session) return;
    const result = await session.graphql('{currentWorkspace{id metadataVersion}}');
    setWorkspace(previous => previous?.id === result.currentWorkspace.id ? { ...previous, metadataVersion: result.currentWorkspace.metadataVersion } : previous);
    await Promise.all([current.current.core.refetchQueries({ include: 'active' }), current.current.metadata?.refetchQueries({ include: 'active' })]);
  }
  useEffect(() => {
    let disposed = false;
    const releases: Array<() => unknown> = [];
    import('acde:actions').then(({ actions }) => {
      if (disposed) return;
      for (const definition of definitions) releases.push(actions.handle(definition.name, async (args: unknown, call: unknown) => {
        const result = await handlers[definition.name](args, call);
        if (result.ok && !definition.annotations.readOnly) {
          setData(null);
          try { await refreshViews(); }
          catch { setMessage('The action saved data; refresh the CRM view before inspecting it.'); }
        }
        return result;
      }));
      setActionsReady(true);
    }).catch(() => { if (!disposed) setActionsReady(false); });
    return () => { disposed = true; releases.forEach(release => release()); };
  }, []);
  useEffect(() => {
    pending.current?.abort(); setData(null); setChanges(null); setOpen(false);
    setWeights({ ...DEFAULT_WEIGHTS }); setMessage('Load current workspace data to begin.'); setFailed(false);
    if (!workspace?.id) return;
    const saved = localStorage.getItem(`dopame:forecast:v1:${workspace.id}`);
    if (saved) {
      try { setWeights(validateWeights(JSON.parse(saved))); }
      catch { setMessage('Saved scenario is invalid. Defaults are displayed; the saved file was not silently replaced.'); }
    }
    return () => pending.current?.abort();
  }, [workspace?.id]);
  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setFailed(false);
    try { await fn(); }
    catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? (error.name === 'AbortError' ? 'Cancelled. No file was written.' : error.message) : String(error));
    } finally { setBusy(false); }
  }
  async function load() {
    const session = getSession();
    if (!session || !workspace) throw new Error('Sign in before loading CRM data.');
    const controller = new AbortController(); pending.current?.abort(); pending.current = controller;
    setMessage('Reading the active records and custom-field definitions…');
    const snapshot = await loadEssentials(session.graphql, workspace, controller.signal);
    if (current.current.workspace?.id !== snapshot.workspace.id) throw new Error('Workspace changed; this result was discarded.');
    setData(snapshot); setChanges(null);
    setMessage(`Loaded ${snapshot.objects.company.length} companies, ${snapshot.objects.person.length} people and ${snapshot.objects.opportunity.length} opportunities.`);
  }
  async function compareFile() {
    if (!data || !pickers.showOpenFilePicker) throw new Error('Load data and use a session with the system file picker.');
    const [handle] = await pickers.showOpenFilePicker({ multiple: false, types: [{ description: 'Core snapshot', accept: { 'application/json': ['.json'] } }] });
    const file = await handle.getFile();
    if (file.size > MAX_SNAPSHOT_BYTES) throw new Error('Snapshot exceeds 20 MiB.');
    const result = compareSnapshots(JSON.parse(await file.text()), data);
    setChanges(result); setMessage(`Compared with the chosen local snapshot: ${result.length} changed, added or absent records. No CRM data was changed.`);
  }
  async function makeTask(deal: Row) {
    const session = getSession();
    if (!session) throw new Error('Sign in before creating a follow-up.');
    const key = `dopame:followup:v1:${session.workspaceId}:${deal.id}`;
    const existing = localStorage.getItem(key);
    const ids = existing ? JSON.parse(existing) : { taskId: v4(), targetId: v4() };
    // Persist the identifiers before sending either mutation; a retry resumes
    // the same task/link instead of creating a duplicate after a lost response.
    if (!existing) localStorage.setItem(key, JSON.stringify(ids));
    const result = await createFollowupTask(session.graphql, deal, ids);
    await refreshViews();
    setMessage(`Follow-up task saved and linked: ${result.title} (${result.taskId}). Repeating this button reuses the same task.`);
  }
  if (!workspace || workspace.activationStatus !== 'ACTIVE' || !tokenPair) return null;
  const projection = data ? forecast(data, weights) : null;
  const due = data ? followups(data, days) : [];
  const issues = data ? relationshipAudit(data) : [];

  return <>
    <button type="button" aria-label="Dopame tools" onClick={() => setOpen(true)}
      style={{ position: 'fixed', left: 12, bottom: 12, zIndex: 1000, padding: '9px 14px', borderRadius: 8 }}>Dopame tools</button>
    {open && <Modal size="large" isClosable onClose={() => setOpen(false)} ariaLabel="Dopame local tools">
      <Modal.Header><h2 style={{ flex: 1 }}>Dopame local tools</h2><button onClick={() => setOpen(false)}>Close tools</button></Modal.Header>
      <Modal.Content><div className="dopame-tools">
        <style>{`.dopame-tools{max-width:960px;font:14px/1.5 system-ui}.dopame-tools button,.dopame-tools input{padding:7px 10px;margin:4px;border:1px solid #888;border-radius:5px;color:inherit;background:transparent}.dopame-tools button:focus-visible,.dopame-tools input:focus-visible{outline:3px solid #3574de}.dopame-tools button[aria-selected=true]{font-weight:700;border-bottom-width:3px}.dopame-tools button:disabled{opacity:.45}.dopame-tools table{border-collapse:collapse;width:100%;margin:12px 0}.dopame-tools th,.dopame-tools td{text-align:left;border-bottom:1px solid #999;padding:8px;overflow-wrap:anywhere}.dopame-tools input[type=number]{width:72px}.dopame-tools p{margin:8px 0}.dopame-tools small{opacity:.8}`}</style>
        <p><strong>{workspace.displayName}</strong> · {actionsReady ? 'Native agent actions registered' : 'Agent actions unavailable in this session'}</p>
        <p>Local calculations and files. Only this installed CRM is queried; no external AI or reporting service.</p>
        <button disabled={busy} onClick={() => void perform(load)}>Load workspace data</button>
        <p role={failed ? 'alert' : 'status'} aria-live="polite">{message}</p>
        <div role="tablist" aria-label="Local tools">{['Snapshot', 'Forecast', 'Follow-ups', 'Relationships'].map(name =>
          <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>{name}</button>)}</div>
        {!data && <p>Load the workspace to see reports. Data from a previous workspace is never reused.</p>}
        {data && tab === 'Snapshot' && <section aria-label="Portable CRM snapshot">
          <h3>Portable CRM essentials and change review</h3><p>{data.scope}</p>
          <p>Captured {data.capturedAt}. This is not a full database backup and does not restore or delete records.</p>
          <button disabled={busy} onClick={() => void perform(async () => { await saveJson('twenty-core-snapshot.json', data); setMessage('Core snapshot saved to your chosen local file.'); })}>Save core snapshot</button>
          <button disabled={busy} onClick={() => void perform(compareFile)}>Compare saved snapshot</button>
          <table><thead><tr><th>Object</th><th>Active records</th><th>Omitted custom non-text fields</th></tr></thead><tbody>{Object.entries(data.objects).map(([name, records]) => <tr key={name}><td>{name}</td><td>{records.length}</td><td>{data.omittedFields[name]?.length ?? 0}</td></tr>)}</tbody></table>
          {changes && <><p>{changes.length} record changes. An absent record can be deleted, archived or no longer visible; this tool never deletes it.</p>
            <table><thead><tr><th>Object / ID</th><th>Change</th><th>Fields</th></tr></thead><tbody>{changes.slice(0,100).map(change => <tr key={`${change.type}-${change.id}`}><td>{change.type} {change.id}</td><td>{change.change}</td><td>{change.fields?.join(', ')}</td></tr>)}</tbody></table>
            {changes.length > 100 && <p>First 100 changes shown; the saved report contains all changes.</p>}
            <button disabled={busy} onClick={() => void perform(async () => { await saveJson('twenty-core-changes.json', { workspaceId: data.workspace.id, changes }); setMessage('Change review saved locally.'); })}>Save change review</button></>}
        </section>}
        {data && tab === 'Forecast' && projection && <section aria-label="Revenue scenario">
          <h3>Weighted revenue scenario</h3><p>Assumptions, not predictions. No foreign-exchange conversion: currencies stay separate. Unknown stages and invalid amounts are explicitly excluded.</p>
          {STAGES.map(stage => <label key={stage}>{stage} probability (%)<input type="number" min="0" max="100" aria-label={`${stage} probability`} value={weights[stage]} onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 0 && value <= 100) setWeights(previous => ({ ...previous, [stage]: value })); }} /></label>)}
          <button onClick={() => { localStorage.setItem(`dopame:forecast:v1:${workspace.id}`, JSON.stringify(validateWeights(weights))); setMessage('Scenario saved for this workspace on this device.'); }}>Save scenario</button>
          <table><thead><tr><th>Currency</th><th>Deals</th><th>Face value</th><th>Weighted value</th></tr></thead><tbody>{projection.currencies.map(row => <tr key={row.code}><td>{row.code}</td><td>{row.count}</td><td>{money(row.totalMicros, row.code)}</td><td>{money(row.weightedMicros, row.code)}</td></tr>)}</tbody></table>
          <p>{projection.excluded.length} deals excluded. Values use integer micro-units; final display rounds to two decimals.</p>
          {projection.excluded.slice(0,20).map(row => <p key={row.id}>{row.name}: {row.reason}</p>)}
          <button disabled={busy} onClick={() => void perform(async () => { await saveJson('twenty-revenue-scenario.json', { workspaceId: data.workspace.id, capturedAt: data.capturedAt, assumptions: weights, ...projection }); setMessage('Revenue scenario saved locally.'); })}>Save forecast report</button>
        </section>}
        {data && tab === 'Follow-ups' && <section aria-label="Follow-up worklist">
          <h3>Stale and overdue opportunities</h3><label>No-change threshold (days)<input type="number" min="1" max="365" aria-label="Stale threshold days" value={days} onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 1 && value <= 365) setDays(value); }} /></label>
          <p>Standard CUSTOMER-stage deals are excluded. Close-date comparisons use UTC timestamps. A new linked task is due 24 hours after creation; existing tasks keep their due date.</p>
          <p>{due.length} opportunities need review.</p>
          <table><thead><tr><th>Opportunity</th><th>Reason</th><th>Action</th></tr></thead><tbody>{due.map(deal => <tr key={deal.id}><td>{deal.name}</td><td>{deal.reasons.join('; ')}</td><td><button disabled={busy} aria-label={`Create follow-up for ${deal.name}`} onClick={() => void perform(() => makeTask(deal))}>Create linked task</button></td></tr>)}</tbody></table>
        </section>}
        {data && tab === 'Relationships' && <section aria-label="Relationship consistency audit">
          <h3>Cross-object relationship review</h3><p>{issues.length} findings across the complete active-record snapshot. Missing links can be intentional. This report never silently repairs or deletes data.</p>
          <table><thead><tr><th>Record</th><th>Finding</th><th>Explanation</th></tr></thead><tbody>{issues.slice(0,100).map((issue,index) => <tr key={`${issue.id}-${index}`}><td>{issue.name}</td><td>{issue.kind}</td><td>{issue.detail}</td></tr>)}</tbody></table>
          {issues.length > 100 && <p>First 100 findings shown; the exported report includes all findings.</p>}
          <button disabled={busy} onClick={() => void perform(async () => { await saveJson('twenty-relationship-audit.json', { workspaceId: data.workspace.id, capturedAt: data.capturedAt, issues }); setMessage('Relationship review saved locally.'); })}>Save relationship report</button>
        </section>}
      </div></Modal.Content>
    </Modal>}
  </>;
};
