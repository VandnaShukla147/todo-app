// Phase 1 regression tests: TMSDLC-13 (covers TMSDLC-4, 7, 8, 10)
process.env.TODO_DB_PATH = ':memory:';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../../app');
const db = require('../../db');

let server;
let base;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  db.exec("DELETE FROM todos; DELETE FROM sqlite_sequence WHERE name='todos'");
});

async function call(method, path, body, raw) {
  const res = await fetch(base + path, {
    method,
    headers: body !== undefined || raw !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

function assertEnvelope(r, status, code) {
  assert.equal(r.status, status);
  assert.deepEqual(Object.keys(r.body), ['error']);
  assert.equal(r.body.error.code, code);
  assert.equal(typeof r.body.error.message, 'string');
}

const seed = async (n) => {
  const ids = [];
  for (let i = 1; i <= n; i++) ids.push((await call('POST', '/api/todos', { title: `t${i}` })).body.id);
  return ids;
};
const order = () => db.prepare('SELECT id, sort_order FROM todos ORDER BY id').all();

// ---- E1 error envelope
test('E1: unknown route returns 404 envelope', async () => {
  assertEnvelope(await call('GET', '/api/nope'), 404, 'NOT_FOUND');
});

test('E1: malformed JSON returns 400 envelope', async () => {
  assertEnvelope(await call('POST', '/api/todos', undefined, '{bad'), 400, 'BAD_REQUEST');
});

test('E1: missing todo returns 404 envelope (update and delete)', async () => {
  assertEnvelope(await call('PUT', '/api/todos/99999', { title: 'x' }), 404, 'NOT_FOUND');
  assertEnvelope(await call('DELETE', '/api/todos/99999'), 404, 'NOT_FOUND');
});

test('E1: unknown query params and body fields return 400 with details', async () => {
  const q = await call('GET', '/api/todos?foo=1');
  assertEnvelope(q, 400, 'BAD_REQUEST');
  assert.deepEqual(q.body.error.details.unknownFields, ['foo']);
  const b = await call('POST', '/api/todos', { title: 'a', bogus: 1 });
  assertEnvelope(b, 400, 'BAD_REQUEST');
  assert.deepEqual(b.body.error.details.unknownFields, ['bogus']);
});

test('E1: 5xx hides internals', async () => {
  const { sendError } = require('../../errors');
  let payload;
  sendError({ status: () => ({ json: (p) => (payload = p) }) }, 500, 'Internal server error', { secret: 1 });
  assert.deepEqual(payload, { error: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' } });
});

test('E1: invalid id returns 400', async () => {
  assertEnvelope(await call('PUT', '/api/todos/abc', { title: 'x' }), 400, 'BAD_REQUEST');
  assertEnvelope(await call('DELETE', '/api/todos/0'), 400, 'BAD_REQUEST');
});

// ---- E2 validation
test('E2: create without title or with blank title is rejected', async () => {
  const r = await call('POST', '/api/todos', { category: 'home' });
  assertEnvelope(r, 400, 'BAD_REQUEST');
  assert.equal(r.body.error.message, 'Validation failed');
  assert.equal(r.body.error.details.fields.title, 'Title is required');
  assertEnvelope(await call('POST', '/api/todos', { title: '   ' }), 400, 'BAD_REQUEST');
  assertEnvelope(await call('POST', '/api/todos', { title: 5 }), 400, 'BAD_REQUEST');
});

test('E2: invalid priority, category, completed rejected', async () => {
  assertEnvelope(await call('POST', '/api/todos', { title: 'a', priority: 'urgent' }), 400, 'BAD_REQUEST');
  assertEnvelope(await call('POST', '/api/todos', { title: 'a', category: 3 }), 400, 'BAD_REQUEST');
  assertEnvelope(await call('POST', '/api/todos', { title: 'a', completed: 'yes' }), 400, 'BAD_REQUEST');
  const [id] = await seed(1);
  assertEnvelope(await call('PUT', `/api/todos/${id}`, { title: '  ' }), 400, 'BAD_REQUEST');
  assertEnvelope(await call('PUT', `/api/todos/${id}`, {}), 400, 'BAD_REQUEST');
});

test('E2: non-object body rejected', async () => {
  assertEnvelope(await call('POST', '/api/todos', undefined, '[1]'), 400, 'BAD_REQUEST');
});

// ---- E2 normalization
test('E2: create normalizes and applies defaults', async () => {
  const r = await call('POST', '/api/todos', { title: '  Buy milk  ', category: ' home ', priority: ' HIGH ' });
  assert.equal(r.status, 201);
  assert.equal(r.body.title, 'Buy milk');
  assert.equal(r.body.category, 'home');
  assert.equal(r.body.priority, 'high');
  assert.equal(r.body.completed, 0);
  const d = await call('POST', '/api/todos', { title: 'x' });
  assert.equal(d.body.priority, 'medium');
  assert.equal(d.body.category, '');
});

test('E2: update normalizes and stores completed as 0/1', async () => {
  const [id] = await seed(1);
  let r = await call('PUT', `/api/todos/${id}`, { completed: true, priority: 'Low', title: ' new ' });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.completed, r.body.priority, r.body.title], [1, 'low', 'new']);
  r = await call('PUT', `/api/todos/${id}`, { completed: 0 });
  assert.equal(r.body.completed, 0);
});

test('E2: filters are case-insensitive for priority and empty values are unset', async () => {
  await call('POST', '/api/todos', { title: 'a', priority: 'high', category: 'work' });
  await call('POST', '/api/todos', { title: 'b' });
  assert.equal((await call('GET', '/api/todos?priority=HIGH')).body.length, 1);
  assert.equal((await call('GET', '/api/todos?category=&priority=&search=')).body.length, 2);
  assertEnvelope(await call('GET', '/api/todos?priority=bad'), 400, 'BAD_REQUEST');
});

// ---- E5 reorder
test('E5: successful reorder persists order and returns todos', async () => {
  const [a, b, c] = await seed(3);
  const r = await call('PUT', '/api/todos/reorder', { orderedIds: [c, a, b] });
  assert.equal(r.status, 200);
  assert.equal(r.body.success, true);
  assert.deepEqual(r.body.orderedIds, [c, a, b]);
  assert.deepEqual(r.body.todos.map((t) => t.id), [c, a, b]);
});

test('E5: malformed, empty and duplicate ids return 400 without changes', async () => {
  const [a, b] = await seed(2);
  const before = order();
  assertEnvelope(await call('PUT', '/api/todos/reorder', {}), 400, 'BAD_REQUEST');
  assertEnvelope(await call('PUT', '/api/todos/reorder', { orderedIds: [] }), 400, 'BAD_REQUEST');
  assertEnvelope(await call('PUT', '/api/todos/reorder', { orderedIds: ['x', a] }), 400, 'BAD_REQUEST');
  const d = await call('PUT', '/api/todos/reorder', { orderedIds: [a, a, b] });
  assertEnvelope(d, 400, 'BAD_REQUEST');
  assert.deepEqual(d.body.error.details.duplicateIds, [a]);
  assert.deepEqual(order(), before);
});

test('E5: unknown ids return 400 with details.unknownIds, no partial update', async () => {
  const [a, b] = await seed(2);
  const before = order();
  const r = await call('PUT', '/api/todos/reorder', { orderedIds: [b, a, 999] });
  assertEnvelope(r, 400, 'BAD_REQUEST');
  assert.deepEqual(r.body.error.details.unknownIds, [999]);
  assert.deepEqual(order(), before);
});

test('E5: missing ids return 409 with counts, no partial update', async () => {
  const [a, b, c] = await seed(3);
  const before = order();
  const r = await call('PUT', '/api/todos/reorder', { orderedIds: [b, a] });
  assertEnvelope(r, 409, 'CONFLICT');
  assert.deepEqual(r.body.error.details, { missingIds: [c], expectedCount: 3, receivedCount: 2 });
  assert.deepEqual(order(), before);
});
