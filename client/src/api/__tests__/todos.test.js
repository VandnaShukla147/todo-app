import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchTodos, createTodo, reorderTodos } from '../todos.js';

function mockFetch(t, implementation) {
  const originalFetch = global.fetch;
  global.fetch = implementation;
  t.after(() => {
    global.fetch = originalFetch;
  });
}

test('fetchTodos sends filters as query parameters', async (t) => {
  mockFetch(t, async (url) => {
    assert.equal(String(url), '/api/todos?category=Work&priority=high&search=design+review');
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  assert.deepEqual(await fetchTodos({ category: 'Work', priority: 'high', search: 'design review' }), []);
});

test('createTodo normalizes the standard error payload', async (t) => {
  mockFetch(t, async () => new Response(JSON.stringify({
    error: { code: 'BAD_REQUEST', message: 'Title is required', details: { field: 'title' } },
  }), { status: 400, headers: { 'Content-Type': 'application/json' } }));

  await assert.rejects(() => createTodo({ title: ' ' }), (error) => {
    assert.equal(error.name, 'ApiError');
    assert.equal(error.status, 400);
    assert.equal(error.code, 'BAD_REQUEST');
    assert.equal(error.message, 'Title is required');
    assert.deepEqual(error.details, { field: 'title' });
    return true;
  });
});

test('request layer reports network failures consistently', async (t) => {
  mockFetch(t, async () => {
    throw new TypeError('offline');
  });

  await assert.rejects(() => fetchTodos(), (error) => {
    assert.equal(error.name, 'ApiError');
    assert.equal(error.status, 0);
    assert.equal(error.code, 'NETWORK_ERROR');
    assert.equal(error.message, 'offline');
    return true;
  });
});

test('reorderTodos sends the ordered id list', async (t) => {
  mockFetch(t, async (url, options) => {
    assert.equal(String(url), '/api/todos/reorder');
    assert.equal(options.method, 'PUT');
    assert.deepEqual(JSON.parse(options.body), { orderedIds: [4, 2, 7] });
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  assert.deepEqual(await reorderTodos([4, 2, 7]), { success: true });
});
