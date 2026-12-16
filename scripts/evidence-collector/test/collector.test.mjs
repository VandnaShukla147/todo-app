import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect } from '../collect.mjs';
import { createFixtureReader } from '../lib/reader.mjs';
import { unwrapOutput, extractVerdict, extractHandoff, NA } from '../lib/parse.mjs';
import { fixture, OK, FAILED, INTERRUPTED, ABORTED } from './fixture-data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'collector-test-'));
const readAll = (dir) => fs.readdirSync(dir).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
process.env.CODEMIE_HTML_BUILD = process.env.CODEMIE_HTML_BUILD || ''; // exercise the real builder only if present

test('parse: wrapped JSON verdict and handoff block', () => {
  const o = unwrapOutput(JSON.stringify({ verdict: 'APPROVED', summary: 'HANDOFF RECEIVED: x\n=== HANDOFF ===\nk: v\n=== END HANDOFF ===' }));
  assert.equal(extractVerdict('review_2', o.text, o.verdict), 'APPROVED');
  const h = extractHandoff(o.text);
  assert.equal(h.received, 'x');
  assert.match(h.block, /^=== HANDOFF ===[\s\S]*=== END HANDOFF ===$/);
});
test('parse: review without verdict is NOT_AVAILABLE; non-review is null; no handoff is NOT_AVAILABLE', () => {
  assert.equal(extractVerdict('review_output', 'no verdict here', null), NA);
  assert.equal(extractVerdict('test_output', 'verdict: APPROVED', null), null);
  assert.deepEqual(extractHandoff(null), { received: NA, block: NA });
  assert.deepEqual(extractHandoff('plain text'), { received: NA, block: NA });
});

test('latest by default; explicit id and id prefix select others', async () => {
  const r = createFixtureReader(fixture);
  assert.equal((await collect(r, { outRoot: tmp() })).model.execution.id, OK);
  assert.equal((await collect(r, { executionId: FAILED, outRoot: tmp() })).model.execution.id, FAILED);
  assert.equal((await collect(r, { executionId: 'cccccccc', outRoot: tmp() })).model.execution.id, INTERRUPTED);
});

test('target structure: exactly the 8 stage files, summary and html under <execution-id>/', async () => {
  const out = tmp();
  const { dir } = await collect(createFixtureReader(fixture), { outRoot: out });
  assert.equal(path.basename(dir), OK);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['01-ba-analysis.md', '02-planning.md', '03-architecture.md', '04-implementation.md',
    '05-code-review.md', '06-testing.md', '07-deployment.md', '08-documentation.md', 'execution-summary.md', 'pipeline-report.html']);
  assert.deepEqual(fs.readdirSync(out).sort(), ['README.md', OK]);
});

test('succeeded run keeps rework, repeated reviews, verdicts, handoffs, tokens, unmapped states', async () => {
  const { dir, model } = await collect(createFixtureReader(fixture), { outRoot: tmp() });
  const impl = fs.readFileSync(path.join(dir, '04-implementation.md'), 'utf8');
  assert.match(impl, /## rework_1/);
  const rev = fs.readFileSync(path.join(dir, '05-code-review.md'), 'utf8');
  assert.match(rev, /review_output \| CHANGES_REQUIRED/); assert.match(rev, /review_2 \| APPROVED/);
  assert.match(fs.readFileSync(path.join(dir, '08-documentation.md'), 'utf8'), /mystery_node/);
  const sum = fs.readFileSync(path.join(dir, 'execution-summary.md'), 'utf8');
  assert.match(sum, /review_output=CHANGES_REQUIRED -> rework_1 -> review_2=APPROVED/);
  assert.match(sum, /1000 \/ 200 \/ 50/); assert.match(sum, /\$1\.50/);
  assert.match(sum, /rework_2/); // definition stage with no record
  assert.match(sum, /Handoff received/); assert.match(sum, /previous stage, status COMPLETE/);
  assert.equal(model.records.length, 12);
  const html = fs.readFileSync(path.join(dir, 'pipeline-report.html'), 'utf8');
  for (const s of ['review_2', 'CHANGES_REQUIRED', 'APPROVED', 'Succeeded', 'Rework']) assert.ok(html.includes(s), s);
});

test('failed / interrupted / aborted runs all produce reports and mark gaps NOT_AVAILABLE', async () => {
  for (const [id, status] of [[FAILED, 'Failed'], [INTERRUPTED, 'Interrupted'], [ABORTED, 'Aborted']]) {
    const { dir } = await collect(createFixtureReader(fixture), { executionId: id, outRoot: tmp() });
    const files = fs.readdirSync(dir);
    assert.equal(files.length, 10, status);
    const sum = fs.readFileSync(path.join(dir, 'execution-summary.md'), 'utf8');
    assert.match(sum, new RegExp(`\\*\\*${status}\\*\\*`));
    assert.match(sum, /NOT_AVAILABLE/);
    assert.match(fs.readFileSync(path.join(dir, '06-testing.md'), 'utf8'), /NOT_AVAILABLE/);
    assert.match(fs.readFileSync(path.join(dir, 'pipeline-report.html'), 'utf8'), new RegExp(status));
  }
  const f = await collect(createFixtureReader(fixture), { executionId: FAILED, outRoot: tmp() });
  assert.match(fs.readFileSync(path.join(f.dir, '04-implementation.md'), 'utf8'), /implementation_output \(attempt 2\)/);
  assert.match(fs.readFileSync(path.join(f.dir, '04-implementation.md'), 'utf8'), /Graph node execution failed/);
  const i = await collect(createFixtureReader(fixture), { executionId: INTERRUPTED, outRoot: tmp() });
  assert.match(fs.readFileSync(path.join(i.dir, '05-code-review.md'), 'utf8'), /review_output \| CHANGES_REQUIRED \| Interrupted/);
  const a = await collect(createFixtureReader(fixture), { executionId: ABORTED, outRoot: tmp() });
  assert.match(fs.readFileSync(path.join(a.dir, 'execution-summary.md'), 'utf8'), /Cost \| PENDING/);
});

test('thoughts and stage prompts never reach any output file', async () => {
  const out = tmp();
  for (const id of [OK, FAILED, INTERRUPTED, ABORTED]) await collect(createFixtureReader(fixture), { executionId: id, outRoot: out });
  for (const d of fs.readdirSync(out, { withFileTypes: true }).filter((x) => x.isDirectory()))
    for (const [f, txt] of readAll(path.join(out, d.name))) { assert.ok(!txt.includes('SECRET_THOUGHT_TEXT'), f); assert.ok(!txt.includes('SECRET_TASK_PROMPT'), f); }
});

test('existing README preserved; index block regenerated idempotently; foreign files untouched', async () => {
  const out = tmp();
  fs.writeFileSync(path.join(out, 'README.md'), '# Existing\n\nKeep this text.\n');
  fs.writeFileSync(path.join(out, 'old-export.html'), 'legacy');
  await collect(createFixtureReader(fixture), { outRoot: out });
  await collect(createFixtureReader(fixture), { outRoot: out });
  const readme = fs.readFileSync(path.join(out, 'README.md'), 'utf8');
  assert.match(readme, /Keep this text\./);
  assert.equal(readme.match(/collector:start/g).length, 1);
  assert.equal(fs.readFileSync(path.join(out, 'old-export.html'), 'utf8'), 'legacy');
});

test('read-only guarantee: no write-capable SDK call anywhere in collector source', () => {
  const root = path.resolve(HERE, '..');
  const files = ['collect.mjs', 'lib/reader.mjs', 'lib/model.mjs', 'lib/markdown.mjs', 'lib/html.mjs', 'lib/parse.mjs'];
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    assert.ok(!/\.(create|abort|resume|deleteAll|delete|update|post|put|patch)\s*\(/.test(src), `${f} has a write-capable call`);
  }
  const reader = fs.readFileSync(path.join(root, 'lib/reader.mjs'), 'utf8');
  const sdkCalls = [...reader.matchAll(/client\.workflows\.([\s\S]*?)\(/g)].map((m) => m[1].replace(/\s+/g, ''));
  const allowed = new Set(['get', 'list', 'executions']);
  for (const c of sdkCalls) assert.ok(allowed.has(c), `unexpected SDK call: ${c}`);
  assert.ok(!/\bthoughts\b/.test(reader.replace(/\/\/.*$/gm, '')), 'reader must not reference thoughts in code');
});

test('review outputs with separate handoff and findings JSON fields are fully captured', async () => {
  const { dir } = await collect(createFixtureReader(fixture), { outRoot: tmp() });
  const rev = fs.readFileSync(path.join(dir, '05-code-review.md'), 'utf8');
  assert.match(rev, /Review findings/); assert.match(rev, /"severity": "Blocker"/);
  assert.match(rev, /=== HANDOFF ===\nstatus: COMPLETE\n=== END HANDOFF ===/);
  assert.match(fs.readFileSync(path.join(dir, 'pipeline-report.html'), 'utf8'), /Review findings/);
});
