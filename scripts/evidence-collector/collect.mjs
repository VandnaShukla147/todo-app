#!/usr/bin/env node
// Read-only CodeMie execution evidence collector.
// usage: node scripts/evidence-collector/collect.mjs [executionId|latest] [--list] [--workflow-id ID]
//        [--workflow-name NAME] [--out DIR] [--fixture FILE.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLiveReader, createFixtureReader } from './lib/reader.mjs';
import { buildModel, STAGES, fmtTime } from './lib/model.mjs';
import { stageMarkdown, summaryMarkdown } from './lib/markdown.mjs';
import { writeHtml } from './lib/html.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_OUT = path.resolve(HERE, '..', '..', 'evidence', 'codemie-workflow');
const DEFAULT_WORKFLOW = 'TaskManager_Agentic_SDLC';
const START = '<!-- collector:start -->', END = '<!-- collector:end -->';

export async function collect(reader, { executionId = 'latest', outRoot = DEFAULT_OUT } = {}) {
  const workflow = await reader.getWorkflow();
  const list = (await reader.listExecutions()).sort((a, b) => String(b.created_date).localeCompare(String(a.created_date)));
  let ex;
  if (executionId === 'latest') ex = list[0];
  else ex = list.find((x) => x.execution_id === executionId || x.execution_id.startsWith(executionId)) || (await reader.getExecution(executionId));
  if (!ex) throw new Error('No executions found for this workflow.');
  ex = await reader.getExecution(ex.execution_id);
  const states = await reader.listStates(ex.execution_id);
  const outputs = {};
  for (const s of states) outputs[s.id] = await reader.getOutput(ex.execution_id, s.id);
  const model = buildModel({ workflow, execution: ex, states, outputs });

  const dir = path.join(outRoot, ex.execution_id);
  fs.mkdirSync(dir, { recursive: true });
  // Only files this collector generates are replaced; nothing else in the folder is touched.
  for (const f of fs.readdirSync(dir)) if (/^0[1-8]-.*\.md$/.test(f)) fs.rmSync(path.join(dir, f));
  for (const g of model.groups) fs.writeFileSync(path.join(dir, g.file), stageMarkdown(g, model));
  fs.writeFileSync(path.join(dir, 'execution-summary.md'), summaryMarkdown(model));
  const html = writeHtml(model, path.join(dir, 'pipeline-report.html'));
  updateIndex(outRoot);
  return { dir, model, html, files: [...STAGES.map((s) => s.file), 'execution-summary.md', 'pipeline-report.html'] };
}

// Regenerates only the marked block of the existing README; the rest of it is preserved.
export function updateIndex(outRoot) {
  const rows = [];
  for (const d of fs.readdirSync(outRoot, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const p = path.join(outRoot, d.name, 'execution-summary.md');
    if (!fs.existsSync(p)) continue;
    const m = /<!-- collector-meta: (\{.*\}) -->/.exec(fs.readFileSync(p, 'utf8'));
    if (m) rows.push({ id: d.name, ...JSON.parse(m[1]) });
  }
  rows.sort((a, b) => String(b.created).localeCompare(String(a.created)));
  const block = [START, '## Collected executions (generated, read-only)', '',
    'Created by `npm run evidence`. Each folder holds eight stage reports, `execution-summary.md` and `pipeline-report.html`.', '',
    '| Execution | Status | Created | Runtime | States |', '|---|---|---|---|---|',
    ...rows.map((r) => `| [${r.id}](${r.id}/execution-summary.md) | ${r.status} | ${r.created} | ${r.runtime} | ${r.stages} |`), END].join('\n');
  const readme = path.join(outRoot, 'README.md');
  const cur = fs.existsSync(readme) ? fs.readFileSync(readme, 'utf8') : '# CodeMie Workflow Execution Evidence\n';
  const next = cur.includes(START) ? cur.replace(new RegExp(`${START}[\\s\\S]*?${END}`), block) : `${cur.trimEnd()}\n\n${block}\n`;
  fs.writeFileSync(readme, next);
}

async function main() {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  const flagVals = new Set(['--workflow-id', '--workflow-name', '--out', '--fixture'].map((n) => a.indexOf(n) + 1).filter((i) => i > 0));
  const positional = a.filter((x, i) => !x.startsWith('--') && !flagVals.has(i))[0] || 'latest';
  const reader = opt('--fixture')
    ? createFixtureReader(JSON.parse(fs.readFileSync(opt('--fixture'), 'utf8')))
    : await createLiveReader({ workflowId: opt('--workflow-id'), workflowName: opt('--workflow-name') || DEFAULT_WORKFLOW });
  if (a.includes('--list')) {
    await reader.getWorkflow();
    for (const e of (await reader.listExecutions()).sort((x, y) => String(y.created_date).localeCompare(String(x.created_date))))
      console.log(`${e.execution_id}  ${String(e.overall_status).padEnd(12)} ${e.created_date}`);
    return;
  }
  const r = await collect(reader, { executionId: positional, outRoot: path.resolve(opt('--out') || DEFAULT_OUT) });
  console.log(`Execution ${r.model.execution.id}  status=${r.model.execution.status}  states=${r.model.records.length}`);
  console.log(`Wrote ${r.dir}`);
  console.log(`HTML: ${r.html.styled ? 'CodeMie design system' : 'fallback styling'} (${r.html.log})`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
