const BASE = '/api/todos';

export class ApiError extends Error {
  constructor({ status, code, message, details } = {}) {
    super(message || 'API request failed');
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function fetchJson(url, options = {}) {
  let res;
  try {
    res = await fetch(url, options);
  } catch (err) {
    // Network-level failure: preserve original error semantics.
    throw err;
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch (_) {
    payload = null;
  }

  if (!res.ok) {
    const envelope = payload && typeof payload === 'object' ? payload.error : null;
    const code = envelope && typeof envelope === 'object' ? envelope.code : undefined;
    const message =
      (envelope && typeof envelope === 'object' && envelope.message) ||
      res.statusText ||
      'Request failed';
    const details = envelope && typeof envelope === 'object' ? envelope.details : undefined;

    throw new ApiError({
      status: res.status,
      code,
      message,
      details,
    });
  }

  return payload;
}

export function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  return fetchJson(`${BASE}${query ? `?${query}` : ''}`);
}

export function createTodo(data) {
  return fetchJson(BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data ?? {}),
  });
}

export function updateTodo(id, data) {
  return fetchJson(`${BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data ?? {}),
  });
}

export function deleteTodo(id) {
  return fetchJson(`${BASE}/${id}`, { method: 'DELETE' });
}

export function reorderTodos(orderedIds) {
  return fetchJson(`${BASE}/reorder`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderedIds }),
  });
}