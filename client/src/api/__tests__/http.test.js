import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { apiFetch, ApiError, describeError } from '../http.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const mock = (status, body) => {
  globalThis.fetch = async () => ({ ok: status < 400, status, json: async () => body });
};

test('returns parsed JSON on success', async () => {
  mock(200, [{ id: 1 }]);
  assert.deepEqual(await apiFetch('/x'), [{ id: 1 }]);
});

test('maps error envelope to ApiError', async () => {
  mock(409, { error: { code: 'CONFLICT', message: 'missing', details: { missingIds: [3] } } });
  await assert.rejects(apiFetch('/x'), (e) => {
    assert.ok(e instanceof ApiError);
    assert.equal(e.status, 409);
    assert.equal(e.code, 'CONFLICT');
    assert.equal(e.message, 'missing');
    assert.deepEqual(e.details, { missingIds: [3] });
    return true;
  });
});

test('handles non-envelope error and network failure', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => { throw new Error('no json'); } });
  await assert.rejects(apiFetch('/x'), (e) => e.code === 'INTERNAL_SERVER_ERROR' && e.status === 500);
  globalThis.fetch = async () => { throw new TypeError('down'); };
  await assert.rejects(apiFetch('/x'), (e) => e.code === 'NETWORK_ERROR' && e.status === 0);
});

test('describeError prefers field messages and friendly 409', () => {
  const v = new ApiError({ status: 400, code: 'BAD_REQUEST', message: 'Validation failed', details: { fields: { title: 'Title is required' } } });
  assert.equal(describeError(v), 'Title is required');
  assert.match(describeError(new ApiError({ status: 409, code: 'CONFLICT', message: 'm' })), /refresh/);
  assert.equal(describeError(new Error('x')), 'Something went wrong');
});
