import { apiFetch } from './http.js';

const BASE = '/api/todos';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

export function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  return apiFetch(`${BASE}${query ? `?${query}` : ''}`);
}

export function createTodo(data) {
  return apiFetch(BASE, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(data) });
}

export function updateTodo(id, data) {
  return apiFetch(`${BASE}/${id}`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify(data) });
}

export function deleteTodo(id) {
  return apiFetch(`${BASE}/${id}`, { method: 'DELETE' });
}

export function reorderTodos(orderedIds) {
  return apiFetch(`${BASE}/reorder`, { method: 'PUT', headers: JSON_HEADERS, body: JSON.stringify({ orderedIds }) });
}
