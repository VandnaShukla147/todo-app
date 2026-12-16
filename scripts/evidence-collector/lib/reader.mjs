// READ-ONLY adapter between the CodeMie platform and the collector.
// Allowed SDK calls: workflows.get / workflows.list, executions.list / executions.get,
// states.list / states.getOutput. Nothing else is referenced anywhere in this project
// (enforced by workflow/test/collector.test.mjs).
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Whitelist of state fields we keep. `thoughts` is deliberately NOT here: it is dropped at
// this boundary and never stored, rendered or logged. `task` (the stage prompt) is omitted too.
const STATE_FIELDS = ['id', 'name', 'state_id', 'status', 'started_at', 'completed_at',
  'iteration_number', 'preceding_state_ids', 'history_index'];

export function sanitizeState(s) {
  const o = {};
  for (const k of STATE_FIELDS) o[k] = s?.[k] ?? null;
  return o;
}

export function sanitizeExecution(e) {
  return {
    execution_id: e.execution_id, workflow_id: e.workflow_id ?? null,
    overall_status: e.overall_status ?? null, created_date: e.created_date ?? null,
    updated_date: e.updated_date ?? null, prompt: e.prompt ?? null,
    created_by_name: e.created_by?.name ?? null, tokens_usage: e.tokens_usage ?? null,
  };
}

// Keep fetching pages until one adds nothing new (the backend may cap per_page).
async function pageAll(fetchPage, keyOf, perPage = 100, maxPages = 50) {
  const seen = new Set(); const all = [];
  for (let page = 0; page < maxPages; page++) {
    const rows = await fetchPage(page, perPage);
    let added = 0;
    for (const r of rows || []) { const k = keyOf(r); if (!seen.has(k)) { seen.add(k); all.push(r); added++; } }
    if (!added) break;
  }
  return all;
}

async function loadClient() {
  const root = process.env.CODEMIE_CLI_DIR ||
    path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), '@codemieai', 'code');
  const mod = await import(pathToFileURL(path.join(root, 'dist', 'utils', 'sdk-client.js')).href);
  return mod.getCodemieClient(true);
}

export async function createLiveReader({ workflowId, workflowName }) {
  const client = await loadClient();
  let wf = workflowId;
  return {
    kind: 'live',
    async getWorkflow() {
      if (!wf) {
        const rows = await client.workflows.list({ search: workflowName, page: 0, per_page: 50 });
        const hit = rows.find((r) => r.name === workflowName);
        if (!hit) throw new Error(`Workflow "${workflowName}" not found for this account (use --workflow-id).`);
        wf = hit.id;
      }
      const w = await client.workflows.get(wf);
      return { id: w.id, name: w.name, yaml: w.yaml_config ?? null };
    },
    async listExecutions() {
      const rows = await pageAll((page, per_page) => client.workflows.executions(wf).list({ page, per_page }), (e) => e.execution_id);
      return rows.map(sanitizeExecution);
    },
    async getExecution(id) { return sanitizeExecution(await client.workflows.executions(wf).get(id)); },
    async listStates(execId) {
      const svc = client.workflows.executions(wf).states(execId);
      const rows = await pageAll((page, per_page) => svc.list({ page, per_page }), (s) => s.id);
      return rows.map(sanitizeState);
    },
    async getOutput(execId, stateId) {
      const o = await client.workflows.executions(wf).states(execId).getOutput(stateId);
      return o?.output ?? null;
    },
  };
}

// Same interface, backed by local data (tests / offline demo).
export function createFixtureReader(data) {
  return {
    kind: 'fixture',
    async getWorkflow() { return data.workflow; },
    async listExecutions() { return data.executions.map(sanitizeExecution); },
    async getExecution(id) {
      const e = data.executions.find((x) => x.execution_id === id);
      if (!e) throw new Error(`Execution ${id} not found in fixture`);
      return sanitizeExecution(e);
    },
    async listStates(execId) { return (data.states[execId] || []).map(sanitizeState); },
    async getOutput(_execId, stateId) { return data.outputs?.[stateId] ?? null; },
  };
}
