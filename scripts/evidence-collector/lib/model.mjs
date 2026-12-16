import { NA, unwrapOutput, extractVerdict, extractHandoff } from './parse.mjs';

// Maps real workflow states onto the eight stage reports. Rework passes belong to
// implementation (they re-run the implementation assistant); every review pass belongs to code review.
export const STAGES = [
  { file: '01-ba-analysis.md', title: 'BA analysis', match: /^ba_analysis$/ },
  { file: '02-planning.md', title: 'Planning', match: /^planning_output$/ },
  { file: '03-architecture.md', title: 'Architecture', match: /^architecture_output$/ },
  { file: '04-implementation.md', title: 'Implementation and rework', match: /^(implementation_output|rework_\d+)$/ },
  { file: '05-code-review.md', title: 'Code review', match: /^review_(output|\d+)$/ },
  { file: '06-testing.md', title: 'Testing', match: /^test_output$/ },
  { file: '07-deployment.md', title: 'Build and deployment', match: /^build_deploy_output$/ },
  { file: '08-documentation.md', title: 'Documentation and closing states', match: /^(documentation_output|final_summary|result_finalizer_node)$/ },
];

const utc = (s) => (s ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z') : null);
const secs = (a, b) => (a && b ? Math.round((b - a) / 1000) : null);

export const fmtTime = (d) => (d ? d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : NA);
export function fmtDur(s) {
  if (s == null) return NA;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}h ${m}m ${r}s` : m ? `${m}m ${r}s` : `${r}s`;
}

export function definitionStageIds(yaml) {
  if (!yaml) return null;
  const i = yaml.search(/^states:\s*$/m);
  if (i < 0) return null;
  const rest = yaml.slice(i).split('\n').slice(1);
  const ids = [];
  for (const line of rest) {
    if (/^\S/.test(line)) break;
    const m = /^ {2}- id:\s*(\S+)/.exec(line);
    if (m && !/^(start|end|switch_\d+)$/.test(m[1])) ids.push(m[1]);
  }
  return ids;
}

function tokens(u) {
  if (!u) return { input: NA, output: NA, cached: NA, cost: NA };
  const n = (v) => (typeof v === 'number' ? v : NA);
  let cost = NA;
  if (u.money_spent_unavailable) cost = NA;
  else if (u.money_spent_pending) cost = 'PENDING';
  else if (typeof u.money_spent === 'number') cost = `$${u.money_spent.toFixed(2)}`;
  return { input: n(u.input_tokens), output: n(u.output_tokens), cached: n(u.cached_tokens), cost };
}

export function buildModel({ workflow, execution, states, outputs, generatedAt = new Date() }) {
  const ordered = [...states].sort((a, b) => {
    const x = utc(a.started_at)?.getTime() ?? Infinity, y = utc(b.started_at)?.getTime() ?? Infinity;
    return x - y || (a.history_index ?? 0) - (b.history_index ?? 0);
  });
  const seen = {};
  let prevEnd = null;
  const records = ordered.map((s, i) => {
    seen[s.name] = (seen[s.name] || 0) + 1;
    const raw = outputs[s.id] ?? null;
    const { text, verdict: wrapped, handoff: wrappedHandoff, findings } = unwrapOutput(raw);
    const hf = extractHandoff(text);
    if (hf.block === NA && wrappedHandoff && wrappedHandoff.trim()) hf.block = wrappedHandoff.trim();
    const start = utc(s.started_at), end = utc(s.completed_at);
    const rec = {
      seq: i + 1, name: s.name, attempt: seen[s.name], stateId: s.id, status: s.status || NA,
      start, end, durationSec: secs(start, end), waitBeforeSec: prevEnd && start ? Math.max(0, secs(prevEnd, start)) : null,
      precedingStates: s.preceding_state_ids || null,
      outputAvailable: raw != null && String(raw).length > 0, output: raw ?? null,
      verdict: extractVerdict(s.name, text, wrapped),
      handoff: hf, findings: findings ?? null,
    };
    if (end) prevEnd = end;
    return rec;
  });

  const groups = STAGES.map((st) => ({ ...st, records: [] }));
  const unmapped = [];
  for (const r of records) {
    const g = groups.find((x) => x.match.test(r.name));
    if (g) g.records.push(r); else unmapped.push(r);
  }
  // Unmapped states are never dropped: they are appended to the last report and flagged.
  groups[groups.length - 1].unmapped = unmapped;

  const first = records.find((r) => r.start)?.start ?? null;
  const last = [...records].reverse().find((r) => r.end)?.end ?? null;
  const reviews = records.filter((r) => r.verdict !== null);
  const reworks = records.filter((r) => /^rework_\d+$/.test(r.name));
  const defIds = definitionStageIds(workflow?.yaml);
  const recorded = new Set(records.map((r) => r.name));
  const noRecord = defIds ? defIds.filter((id) => !recorded.has(id)) : null;

  return {
    workflow: { id: workflow?.id ?? NA, name: workflow?.name ?? NA },
    execution: {
      id: execution.execution_id, status: execution.overall_status || NA,
      created: utc(execution.created_date), prompt: execution.prompt || NA,
      firstStart: first, lastEnd: last, runtimeSec: secs(first, last),
      tokens: tokens(execution.tokens_usage),
    },
    records, groups, reviews, reworks, noRecord, generatedAt,
  };
}
