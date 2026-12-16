import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { NA } from './parse.mjs';
import { fmtTime, fmtDur } from './model.mjs';

const esc = (s) => String(s ?? NA).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const label = (r) => (r.attempt > 1 ? `${r.name} (attempt ${r.attempt})` : r.name);
const STATUS = { Succeeded: 'success', Failed: 'error', Interrupted: 'warning', Aborted: 'not-started', 'In Progress': 'in-progress', 'Not Started': 'pending' };
const badge = (status) => `<span class="badge badge-${STATUS[status] || 'pending'}"><span class="badge-dot"></span>${esc(status)}</span>`;
const vbadge = (v) => (v === null ? '' : `<span class="badge badge-${v === 'APPROVED' ? 'success' : v === 'CHANGES_REQUIRED' ? 'warning' : 'pending'}"><span class="badge-dot"></span>${esc(v)}</span>`);

function title(m) {
  const e = m.execution, n = m.records.length;
  const loops = m.reworks.length ? `, ${m.reworks.length} rework pass${m.reworks.length > 1 ? 'es' : ''}` : '';
  return `${m.workflow.name} run ${e.id.slice(0, 8)}: ${e.status}, ${n} state record${n === 1 ? '' : 's'}${loops}`;
}

function stageCard(r, maxDur) {
  const pct = r.durationSec != null && maxDur ? Math.max(2, Math.round((r.durationSec / maxDur) * 100)) : 0;
  return `
<div class="card mt-4" id="s${r.seq}">
  <div class="card-header">
    <div class="card-title">${String(r.seq).padStart(2, '0')} ${esc(label(r))}</div>
    <div class="card-description">${badge(r.status)} ${vbadge(r.verdict)}</div>
  </div>
  <div class="card-body">
    <dl class="dl-grid">
      <dt>Started</dt><dd>${esc(fmtTime(r.start))}</dd>
      <dt>Completed</dt><dd>${esc(fmtTime(r.end))}</dd>
      <dt>Duration</dt><dd>${esc(fmtDur(r.durationSec))}</dd>
      <dt>Wait before start</dt><dd>${esc(fmtDur(r.waitBeforeSec))}</dd>
      <dt>Preceded by</dt><dd>${esc(r.precedingStates?.length ? r.precedingStates.join(', ') : NA)}</dd>
      <dt>Handoff received</dt><dd>${esc(r.handoff.received)}</dd>
    </dl>
    ${pct ? `<div class="progress-bar mt-2"><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div></div>` : ''}
    <details class="mt-3"><summary>Handoff produced</summary><pre class="bg-secondary rounded-md p-3 mt-2">${esc(r.handoff.block)}</pre></details>
    ${r.findings ? `<details class="mt-2"><summary>Review findings</summary><pre class="bg-secondary rounded-md p-3 mt-2">${esc(JSON.stringify(r.findings, null, 2))}</pre></details>` : ""}
    <details class="mt-2"><summary>Full stage output</summary><pre class="bg-secondary rounded-md p-3 mt-2">${r.outputAvailable ? esc(r.output) : NA}</pre></details>
  </div>
</div>`;
}

export function renderHtmlSource(m) {
  const e = m.execution, t = e.tokens;
  const maxDur = Math.max(0, ...m.records.map((r) => r.durationSec || 0));
  const chain = m.records.filter((r) => r.verdict !== null || /^rework_/.test(r.name));
  const verdicts = m.reviews.length ? m.reviews.map((r) => `${r.verdict === NA ? NA : r.verdict}`).join(' then ') : NA;
  const timelineRows = m.records.map((r) => `<tr><td class="td-number">${r.seq}</td><td><a href="#s${r.seq}">${esc(label(r))}</a></td><td>${badge(r.status)}</td><td>${esc(fmtTime(r.start))}</td><td class="td-number">${esc(fmtDur(r.durationSec))}</td><td class="td-number">${esc(fmtDur(r.waitBeforeSec))}</td><td>${vbadge(r.verdict) || '-'}</td></tr>`).join('');
  const chainRows = chain.length ? chain.map((r) => `<tr><td class="td-number">${r.seq}</td><td>${esc(label(r))}</td><td>${r.verdict !== null ? vbadge(r.verdict) : 'Rework pass, ' + badge(r.status)}</td></tr>`).join('') : '';
  return `<!DOCTYPE html>
<html lang="en" class="light">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title(m))}</title>
<style>/* __CODEMIE_CSS__ */</style>
<style>
  pre { white-space: pre-wrap; overflow: auto; max-height: 32rem; font-size: 0.8rem; }
  summary { cursor: pointer; color: var(--color-text-muted); }
</style>
</head>
<body class="p-6"><div class="container">
<header class="page-header"><div>
  <h1>${esc(title(m))}</h1>
  <p class="page-subtitle">Execution ${esc(e.id)} · created ${esc(fmtTime(e.created))} · generated ${esc(fmtTime(m.generatedAt))}</p>
</div></header>
<div class="alert alert-info">Read-only copy of one execution from the CodeMie web platform. Times are UTC. NOT_AVAILABLE means the platform returned no value for that field; nothing is inferred. The platform's thoughts field is not collected.</div>

<div class="stat-grid mt-4">
  <div class="stat-card"><span class="stat-card-label">Status</span><span class="stat-card-value">${esc(e.status)}</span><span class="stat-card-desc">Overall status reported by the platform</span></div>
  <div class="stat-card"><span class="stat-card-label">Runtime</span><span class="stat-card-value">${esc(fmtDur(e.runtimeSec))}</span><span class="stat-card-desc">First state start to last state end, including approval pauses</span></div>
  <div class="stat-card"><span class="stat-card-label">Review verdicts</span><span class="stat-card-value">${m.reviews.length}</span><span class="stat-card-desc">${esc(verdicts)}</span></div>
  <div class="stat-card"><span class="stat-card-label">Rework passes</span><span class="stat-card-value">${m.reworks.length}</span><span class="stat-card-desc">States named rework_N in this run</span></div>
  <div class="stat-card"><span class="stat-card-label">Tokens in / out</span><span class="stat-card-value">${esc(t.input)} / ${esc(t.output)}</span><span class="stat-card-desc">Cached: ${esc(t.cached)}. Cost: ${esc(t.cost)}. Whole execution, not per stage</span></div>
</div>

<h2 class="mt-8 mb-3">Timeline</h2>
<div class="card"><div class="card-body"><div class="table-wrapper"><table class="table">
<thead><tr><th class="td-number">#</th><th>State</th><th>Status</th><th>Started</th><th class="td-number">Duration</th><th class="td-number">Wait before</th><th>Verdict</th></tr></thead>
<tbody>${timelineRows || '<tr><td colspan="7">NOT_AVAILABLE: no state records</td></tr>'}</tbody></table></div></div></div>

<h2 class="mt-8 mb-3">Review and rework chain</h2>
<div class="card"><div class="card-body">${chainRows ? `<div class="table-wrapper"><table class="table"><thead><tr><th class="td-number">#</th><th>State</th><th>Result</th></tr></thead><tbody>${chainRows}</tbody></table></div>` : '<p>NOT_AVAILABLE: no review state in this execution.</p>'}</div></div>

<h2 class="mt-8 mb-3">Stage reports</h2>
${m.groups.map((g) => `<p class="text-sm text-muted mt-2"><code>${esc(g.file)}</code> ${esc(g.title)}: ${g.records.length ? esc(g.records.map(label).join(', ')) : 'NOT_AVAILABLE, no state record'}</p>`).join('')}

<h2 class="mt-8 mb-3">Stage outputs and handoffs</h2>
${m.records.map((r) => stageCard(r, maxDur)).join('') || '<p>NOT_AVAILABLE</p>'}

<h2 class="mt-8 mb-3">Definition stages with no state record</h2>
<div class="card"><div class="card-body"><p>${m.noRecord == null ? 'NOT_AVAILABLE: live workflow definition could not be read.' : m.noRecord.length ? esc(m.noRecord.join(', ')) : 'None: every stage in the definition has a record.'}</p></div></div>

<h2 class="mt-8 mb-3">Input prompt</h2>
<div class="card"><div class="card-body"><pre class="bg-secondary rounded-md p-3">${esc(e.prompt)}</pre></div></div>
</div></body></html>`;
}

const FALLBACK_CSS = 'body{font-family:system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;line-height:1.5}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #8884;padding:.35rem .5rem;text-align:left}.card{border:1px solid #8884;border-radius:8px;padding:1rem;margin:1rem 0}.badge{border:1px solid #8886;border-radius:99px;padding:0 .5rem}pre{background:#8881;padding:.75rem;overflow:auto;white-space:pre-wrap}.stat-grid{display:flex;gap:1rem;flex-wrap:wrap}.stat-card{border:1px solid #8884;border-radius:8px;padding:.75rem;display:flex;flex-direction:column}';

// Builds the page with the CodeMie design system when its build script is installed;
// otherwise writes a plainly styled page so evidence is never blocked on styling.
export function writeHtml(m, outPath) {
  const src = renderHtmlSource(m);
  const buildScript = process.env.CODEMIE_HTML_BUILD ||
    path.join(os.homedir(), '.codemie', 'claude-plugin', 'skills', 'codemie-html-report', 'scripts', 'build.mjs');
  if (fs.existsSync(buildScript)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-html-'));
    const srcPath = path.join(tmp, 'report.src.html');
    fs.writeFileSync(srcPath, src);
    const r = spawnSync(process.execPath, [buildScript, srcPath, '--out', outPath, '--position', 'bottom'], { encoding: 'utf8' });
    fs.rmSync(tmp, { recursive: true, force: true });
    if (fs.existsSync(outPath) && r.status !== 1) return { styled: true, buildExit: r.status, log: (r.stdout || '').trim().split('\n').slice(-3).join(' | ') };
  }
  fs.writeFileSync(outPath, src.replace('/* __CODEMIE_CSS__ */', FALLBACK_CSS));
  return { styled: false, buildExit: null, log: 'design-system build script not found; used fallback styling' };
}
