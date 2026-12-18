import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchTodos, createTodo, updateTodo, deleteTodo, reorderTodos } from '../todos.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function capture(status = 200, body = {}) {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, opts });
    return { ok: status < 400, status, json: async () => body };
  };
  return calls;
}

test('fetchTodos builds query from set filters only', async () => {
  const calls = capture(200, []);
  await fetchTodos({ category: 'work', priority: '', search: 'a b' });
  assert.equal(calls[0].url, '/api/todos?category=work&search=a+b');
});

test('create/update/delete/reorder use expected methods and bodies', async () => {
  const calls = capture();
  await createTodo({ title: 't' });
  await updateTodo(2, { completed: true });
  await deleteTodo(2);
  await reorderTodos([3, 1]);
  assert.deepEqual(calls.map((c) => [c.opts?.method, c.url]), [
    ['POST', '/api/todos'], ['PUT', '/api/todos/2'], ['DELETE', '/api/todos/2'], ['PUT', '/api/todos/reorder'],
  ]);
  assert.equal(calls[3].opts.body, JSON.stringify({ orderedIds: [3, 1] }));
});

test('API errors surface as thrown ApiError', async () => {
  capture(400, { error: { code: 'BAD_REQUEST', message: 'Validation failed' } });
  await assert.rejects(createTodo({}), (e) => e.name === 'ApiError' && e.status === 400);
});
