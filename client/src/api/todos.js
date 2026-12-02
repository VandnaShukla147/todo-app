const BASE = '/api/todos';

import { apiFetch } from './http';

export async function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  return apiFetch(`${BASE}${query ? `?${query}` : ''}`);
}

export async function createTodo(data) {
  return apiFetch(BASE, {
    method: 'POST',
    body: data,
  });
}

export async function updateTodo(id, data) {
  return apiFetch(`${BASE}/${id}`, {
    method: 'PUT',
    body: data,
  });
}

export async function deleteTodo(id) {
  return apiFetch(`${BASE}/${id}`, {
    method: 'DELETE',
  });
}

export async function reorderTodos(orderedIds) {
  return apiFetch(`${BASE}/reorder`, {
    method: 'PUT',
    body: { orderedIds },
  });
}