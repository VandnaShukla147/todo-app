// Synthetic local fixtures (no real project data). Every state carries a planted `thoughts`
// value so tests can prove it never reaches an output file.
const T = [{ text: 'SECRET_THOUGHT_TEXT' }];
const HANDOFF = (n) => `HANDOFF RECEIVED: previous stage, status COMPLETE, open_issues none\n\n## Body ${n}\ncontent for ${n}\n\n=== HANDOFF ${n} ===\nstatus: COMPLETE\nverdict: n/a\nopen_issues: none\nnext_stage_needs: continue\n=== END HANDOFF ===`;
const REVIEW = (v, n) => JSON.stringify({ verdict: v, summary: HANDOFF(n) });
const st = (execution_id, id, name, status, a, z, extra = {}) => ({ id, execution_id, name, status, started_at: a, completed_at: z, thoughts: T, task: 'SECRET_TASK_PROMPT', ...extra });
const wf = { id: 'wf-1', name: 'TaskManager_Agentic_SDLC', yaml: 'assistants:\n  - id: a\nstates:\n  - id: ba_analysis\n  - id: planning_output\n  - id: rework_2\n  - id: switch_1\n    type: switch\n  - id: start\n  - id: end\n' };
const ex = (execution_id, status, created, tok) => ({ execution_id, workflow_id: 'wf-1', overall_status: status, created_date: created, prompt: 'Run phase 1', created_by: { name: 'Tester' }, tokens_usage: tok });

export const OK = 'aaaaaaaa-0000-0000-0000-000000000001';
export const FAILED = 'bbbbbbbb-0000-0000-0000-000000000002';
export const INTERRUPTED = 'cccccccc-0000-0000-0000-000000000003';
export const ABORTED = 'dddddddd-0000-0000-0000-000000000004';

const okStates = [
  st(OK, 'o1', 'ba_analysis', 'Succeeded', '2026-01-01T10:00:00', '2026-01-01T10:01:00'),
  st(OK, 'o2', 'planning_output', 'Succeeded', '2026-01-01T10:02:00', '2026-01-01T10:03:00'),
  st(OK, 'o3', 'architecture_output', 'Succeeded', '2026-01-01T10:03:30', '2026-01-01T10:05:00'),
  st(OK, 'o4', 'implementation_output', 'Succeeded', '2026-01-01T10:05:10', '2026-01-01T10:08:00'),
  st(OK, 'o5', 'review_output', 'Succeeded', '2026-01-01T10:08:10', '2026-01-01T10:09:00'),
  st(OK, 'o6', 'rework_1', 'Succeeded', '2026-01-01T10:30:00', '2026-01-01T10:31:00'),
  st(OK, 'o7', 'review_2', 'Succeeded', '2026-01-01T10:31:10', '2026-01-01T10:32:00'),
  st(OK, 'o8', 'test_output', 'Succeeded', '2026-01-01T10:32:10', '2026-01-01T10:33:00'),
  st(OK, 'o9', 'build_deploy_output', 'Succeeded', '2026-01-01T10:33:10', '2026-01-01T10:34:00'),
  st(OK, 'o10', 'documentation_output', 'Succeeded', '2026-01-01T10:34:10', '2026-01-01T10:35:00'),
  st(OK, 'o11', 'final_summary', 'Succeeded', '2026-01-01T10:35:10', '2026-01-01T10:36:00'),
  st(OK, 'o12', 'mystery_node', 'Succeeded', '2026-01-01T10:36:10', '2026-01-01T10:37:00'),
];
const names = ['ba', 'plan', 'arch', 'impl', null, 'rework', null, 'test', 'deploy', 'doc', 'final', 'mystery'];

export const fixture = {
  workflow: wf,
  executions: [
    ex(OK, 'Succeeded', '2026-01-01T10:00:00', { input_tokens: 1000, output_tokens: 200, cached_tokens: 50, money_spent: 1.5 }),
    ex(FAILED, 'Failed', '2025-12-31T09:00:00', null),
    ex(INTERRUPTED, 'Interrupted', '2025-12-30T09:00:00', { input_tokens: 10, output_tokens: 5, cached_tokens: 0, money_spent_unavailable: true }),
    ex(ABORTED, 'Aborted', '2025-12-29T09:00:00', { input_tokens: 10, output_tokens: 5, cached_tokens: 0, money_spent_pending: true }),
  ],
  states: {
    [OK]: okStates,
    [FAILED]: [
      st(FAILED, 'f1', 'ba_analysis', 'Succeeded', '2025-12-31T09:00:00', '2025-12-31T09:01:00'),
      st(FAILED, 'f2', 'implementation_output', 'Failed', '2025-12-31T09:02:00', '2025-12-31T09:02:30'),
      st(FAILED, 'f3', 'implementation_output', 'Failed', '2025-12-31T09:03:00', '2025-12-31T09:03:30'),
    ],
    [INTERRUPTED]: [
      st(INTERRUPTED, 'i1', 'implementation_output', 'Succeeded', '2025-12-30T09:00:00', '2025-12-30T09:05:00'),
      st(INTERRUPTED, 'i2', 'review_output', 'Interrupted', '2025-12-30T09:06:00', null),
    ],
    [ABORTED]: [st(ABORTED, 'a1', 'architecture_output', 'Aborted', '2025-12-29T09:00:00', null)],
  },
  outputs: {
    ...Object.fromEntries(okStates.map((s, i) => [s.id, names[i] ? HANDOFF(names[i]) : s.name === 'review_output' ? REVIEW('CHANGES_REQUIRED', 'r1') : REVIEW('APPROVED', 'r2')])),
    f1: HANDOFF('ba'), f2: 'Graph node execution failed. ', f3: 'Graph node execution failed. ',
    i1: HANDOFF('impl'), i2: REVIEW('CHANGES_REQUIRED', 'ri'),
    a1: null,
  },
};

// Real review outputs keep the handoff and findings in separate JSON fields.
fixture.outputs.o5 = JSON.stringify({ verdict: 'CHANGES_REQUIRED', summary: 'HANDOFF RECEIVED: impl, status COMPLETE', findings: [{ file: 'a.js', severity: 'Blocker', fix: 'do x' }], handoff: '=== HANDOFF ===\nstatus: COMPLETE\n=== END HANDOFF ===' });
