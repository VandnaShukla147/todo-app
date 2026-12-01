import { apiFetch } from './http.js';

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

async function apiFetchWithErrors(url, options) {
  let res;
  try {
    res = await apiFetch(url, options);
  } catch (err) {
    // If apiFetch throws (network error or internal), rethrow as-is.
    throw err;
  }

  // If apiFetch returns already-parsed JSON (legacy behavior), pass through.
  // Otherwise, if it returns a Response, handle errors and parse JSON on success.
  if (res && typeof res === 'object' && typeof res.ok === 'boolean') {
    const response = res;

    if (!response.ok) {
      let payload;
      try {
        payload = await response.json();
      } catch (_) {
        payload = null;
      }

      const envelope = payload && typeof payload === 'object' ? payload.error : null;
      const code = envelope && typeof envelope === 'object' ? envelope.code : undefined;
      const message =
        (envelope && typeof envelope === 'object' && envelope.message) ||
        response.statusText ||
        'Request failed';
      const details = envelope && typeof envelope === 'object' ? envelope.details : undefined;

      throw new ApiError({
        status: response.status,
        code,
        message,
        details,
      });
    }

    // Keep success return values (parsed JSON).
    // If there is no body, return null.
    try {
      return await response.json();
    } catch (_) {
      return null;
    }
  }

  return res;
}

export function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  return apiFetchWithErrors(`${BASE}${query ? `?${query}` : ''}`);
}

export function createTodo(data) {
  return apiFetchWithErrors(BASE, { method: 'POST', body: data });
}

export function updateTodo(id, data) {
  return apiFetchWithErrors(`${BASE}/${id}`, { method: 'PUT', body: data });
}

export function deleteTodo(id) {
  return apiFetchWithErrors(`${BASE}/${id}`, { method: 'DELETE' });
}

export function reorderTodos(orderedIds) {
  return apiFetchWithErrors(`${BASE}/reorder`, {
    method: 'PUT',
    body: { orderedIds },
  });
}