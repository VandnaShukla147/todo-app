import test from 'node:test';
import assert from 'node:assert/strict';
import { apiFetch, ApiError } from '../http.js';

test('apiFetch throws ApiError with parsed server error', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () =>
    new Response(JSON.stringify({ error: { code: 'BAD_REQUEST', message: 'Nope' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });

  try {
    await assert.rejects(() => apiFetch('/api/todos'), (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 400);
      assert.equal(err.code, 'BAD_REQUEST');
      assert.equal(err.message, 'Nope');
      return true;
    });
  } finally {
    global.fetch = originalFetch;
  }
});
