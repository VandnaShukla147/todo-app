const BASE = '/api/todos';

async function safeJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function parseJsonOrThrow(res) {
  const data = await safeJson(res);

  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && typeof data.error === 'string' && data.error) ||
      `Request failed with status ${res.status}`;
    throw new Error(message);
  }

  return data;
}

export async function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  const res = await fetch(`${BASE}${query ? `?${query}` : ''}`);
  return parseJsonOrThrow(res);
}

export async function createTodo(data) {
  const res = await fetch(BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return parseJsonOrThrow(res);
}

export async function updateTodo(id, data) {
  const res = await fetch(`${BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return parseJsonOrThrow(res);
}

export async function deleteTodo(id) {
  const res = await fetch(`${BASE}/${id}`, { method: 'DELETE' });
  return parseJsonOrThrow(res);
}

export async function reorderTodos(orderedIds) {
  const res = await fetch(`${BASE}/reorder`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderedIds }),
  });
  return parseJsonOrThrow(res);
}
