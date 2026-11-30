const BASE = '/api/todos';

class ApiError extends Error {
  constructor(message, { status, data, url, method } = {}) {
    super(message || 'API request failed');
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.url = url;
    this.method = method;
  }
}

async function apiFetch(url, { method = 'GET', headers, body } = {}) {
  const init = {
    method,
    headers: {
      ...(body != null ? { 'Content-Type': 'application/json' } : {}),
      ...(headers || {}),
    },
    ...(body != null ? { body: JSON.stringify(body) } : {}),
  };

  const res = await fetch(url, init);

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  let data;
  try {
    data = isJson ? await res.json() : await res.text();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && (data.message || data.error)) ||
      (typeof data === 'string' && data) ||
      `Request failed with status ${res.status}`;
    throw new ApiError(message, { status: res.status, data, url, method });
  }

  return data;
}

export async function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  return apiFetch(`${BASE}${query ? `?${query}` : ''}`, { method: 'GET' });
}

export async function createTodo(data) {
  return apiFetch(BASE, { method: 'POST', body: data });
}

export async function updateTodo(id, data) {
  return apiFetch(`${BASE}/${id}`, { method: 'PUT', body: data });
}

export async function deleteTodo(id) {
  return apiFetch(`${BASE}/${id}`, { method: 'DELETE' });
}

export async function reorderTodos(orderedIds) {
  return apiFetch(`${BASE}/reorder`, {
    method: 'PUT',
    body: { orderedIds },
  });
}