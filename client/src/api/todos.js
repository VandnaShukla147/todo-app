import { apiFetch } from './http.js';

const BASE = '/api/todos';

export function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  return apiFetch(`${BASE}${query ? `?${query}` : ''}`);
}

export function createTodo(data) {
  return apiFetch(BASE, { method: 'POST', body: data });
}

export function updateTodo(id, data) {
  return apiFetch(`${BASE}/${id}`, { method: 'PUT', body: data });
}

export function deleteTodo(id) {
  return apiFetch(`${BASE}/${id}`, { method: 'DELETE' });
}

export function reorderTodos(orderedIds) {
  return apiFetch(`${BASE}/reorder`, {
    method: 'PUT',
    body: { orderedIds },
  });
}
