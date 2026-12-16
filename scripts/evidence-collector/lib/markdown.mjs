import { NA } from './parse.mjs';
import { fmtTime, fmtDur } from './model.mjs';

const fence = (t) => { const n = Math.max(3, ...(String(t).match(/`+/g) || []).map((s) => s.length + 1)); const f = '`'.repeat(n); return `${f}\n${t}\n${f}`; };
const cell = (v) => String(v ?? NA).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const label = (r) => (r.attempt > 1 ? `${r.name} (attempt ${r.attempt})` : r.name);

function recordSection(r, level = '##') {
  const l = [`${level} ${label(r)}`, '',
    '| Field | Value |', '|---|---|',
    `| Sequence in execution | ${r.seq} |`, `| Status | ${r.status} |`,
    `| Started | ${fmtTime(r.start)} |`, `| Completed | ${fmtTime(r.end)} |`,
    `| Duration | ${fmtDur(r.durationSec)} |`, `| Wait before start | ${fmtDur(r.waitBeforeSec)} |`,
    `| Preceded by | ${r.precedingStates?.length ? r.precedingStates.join(', ') : NA} |`];
  if (r.verdict !== null) l.push(`| Review verdict | ${r.verdict} |`);
  l.push('', `**Handoff received:** ${r.handoff.received}`, '', '**Handoff produced:**', '',
    r.handoff.block === NA ? NA : fence(r.handoff.block), '', ...(r.findings ? ['**Review findings (as returned by the stage):**', '', fence(JSON.stringify(r.findings, null, 2)), ''] : []), '**Full output:**', '',
    r.outputAvailable ? fence(r.output) : NA, '');
  return l.join('\n');
}

export function stageMarkdown(g, m) {
  const l = [`# ${g.title}`, '', `Execution \`${m.execution.id}\` of ${m.workflow.name}. Source: CodeMie platform (read-only).`, ''];
  if (!g.records.length && !(g.unmapped?.length)) {
    l.push(`**${NA}**: this execution has no state record for this stage (${g.match.source}).`, '');
    return l.join('\n');
  }
  l.push(`State records in this report: ${g.records.map((r) => `${label(r)} [${r.status}]`).join(', ') || 'none'}`, '');
  if (g.file.startsWith('05')) {
    l.push('## Verdicts in order', '', '| State | Verdict | Status |', '|---|---|---|',
      ...g.records.map((r) => `| ${label(r)} | ${r.verdict} | ${r.status} |`), '');
  }
  for (const r of g.records) l.push(recordSection(r));
  if (g.unmapped?.length) {
    l.push('## States not mapped to a stage report', '',
      'These states exist in the execution but match none of the eight stage reports; kept here so nothing is lost.', '');
    for (const r of g.unmapped) l.push(recordSection(r, '###'));
  }
  return l.join('\n');
}

export function summaryMarkdown(m, files) {
  const e = m.execution, t = e.tokens;
  const meta = { executionId: e.id, status: e.status, created: fmtTime(e.created), runtime: fmtDur(e.runtimeSec), stages: m.records.length };
  const l = [`<!-- collector-meta: ${JSON.stringify(meta)} -->`, `# Execution ${e.id}`, '',
    `Source: CodeMie platform (read-only). Generated ${fmtTime(m.generatedAt)}.`, '',
    '| Field | Value |', '|---|---|',
    `| Workflow | ${m.workflow.name} |`, `| Execution ID | \`${e.id}\` |`, `| Status | **${e.status}** |`,
    `| Created | ${fmtTime(e.created)} |`, `| First state started | ${fmtTime(e.firstStart)} |`,
    `| Last state completed | ${fmtTime(e.lastEnd)} |`, `| Runtime (first start to last end) | ${fmtDur(e.runtimeSec)} |`,
    `| State records | ${m.records.length} |`, `| Rework passes | ${m.reworks.length} |`,
    `| Tokens in / out / cached | ${t.input} / ${t.output} / ${t.cached} |`, `| Cost | ${t.cost} |`, '',
    '## Input prompt', '', e.prompt === NA ? NA : fence(e.prompt), '',
    '## Stage reports', '', '| Report | State records | Last status |', '|---|---|---|',
    ...m.groups.map((g) => `| [${g.file}](${g.file}) | ${[...g.records, ...(g.unmapped || [])].map(label).join(', ') || NA} | ${g.records.length ? g.records.at(-1).status : NA} |`), '',
    '## Review and rework chain', ''];
  if (!m.reviews.length) l.push(`${NA}: no review state in this execution.`, '');
  else {
    l.push('| Seq | State | Verdict | Status |', '|---|---|---|---|', ...m.reviews.map((r) => `| ${r.seq} | ${label(r)} | ${r.verdict} | ${r.status} |`), '',
      `Chain as recorded: ${m.records.filter((r) => r.verdict !== null || /^rework_/.test(r.name)).map((r) => (r.verdict !== null ? `${r.name}=${r.verdict}` : r.name)).join(' -> ')}`, '');
  }
  l.push('## Timeline (every state record)', '', '| Seq | State | Status | Started | Completed | Duration | Wait before | Verdict | Handoff received |', '|---|---|---|---|---|---|---|---|---|',
    ...m.records.map((r) => `| ${r.seq} | ${cell(label(r))} | ${r.status} | ${fmtTime(r.start)} | ${fmtTime(r.end)} | ${fmtDur(r.durationSec)} | ${fmtDur(r.waitBeforeSec)} | ${r.verdict ?? '-'} | ${cell(r.handoff.received.slice(0, 140))} |`), '');
  l.push('## Definition stages with no state record', '',
    m.noRecord == null ? `${NA}: live workflow definition could not be read.` : m.noRecord.length ? m.noRecord.map((x) => `- ${x}`).join('\n') : 'None: every stage in the definition has a record.', '',
    '## Collection notes', '',
    '- Read-only: only workflow get/list, execution get/list and state-output reads were used.',
    '- The SDK `thoughts` field is not retrieved into any file.',
    '- Times are UTC. `NOT_AVAILABLE` means the platform returned no value; nothing is inferred.', '');
  return l.join('\n');
}
