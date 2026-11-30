const BASE = '/api/todos';

class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message || 'API request failed');
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function normalizeErrorPayload(data, fallbackMessage) {
  // Expected: { error: { code, message, details? } }
  if (data && typeof data === 'object') {
    const err = data.error;

    if (err && typeof err === 'object') {
      const code = typeof err.code === 'string' && err.code.trim() ? err.code : undefined;
      const message =
        typeof err.message === 'string' && err.message.trim()
          ? err.message
          : fallbackMessage || 'API request failed';
      const details = Object.prototype.hasOwnProperty.call(err, 'details') ? err.details : undefined;

      return { code, message, details };
    }

    // Legacy: { error: string }
    if (typeof err === 'string' && err.trim()) {
      return { code: 'UNKNOWN_ERROR', message: err, details: undefined };
    }

    // Some servers return { message } or { errorMessage } etc.
    const message =
      (typeof data.message === 'string' && data.message.trim() && data.message) ||
      (typeof data.errorMessage === 'string' && data.errorMessage.trim() && data.errorMessage) ||
      fallbackMessage ||
      'API request failed';

    return { code: 'UNKNOWN_ERROR', message, details: data };
  }

  // Non-JSON or empty
  if (typeof data === 'string' && data.trim()) {
    return { code: 'UNKNOWN_ERROR', message: data, details: undefined };
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: fallbackMessage || 'API request failed',
    details: undefined,
  };
}

async function readResponseBody(res) {
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  try {
    return isJson ? await res.json() : await res.text();
  } catch {
    return null;
  }
}

/**
 * requestJson(url, options)
 * - Do not change successful response payloads.
 * - On error, normalize to a consistent schema and throw ApiError:
 *   { status, code, message, details }
 * - Handle non-JSON error bodies and network errors (code='NETWORK_ERROR').
 */
async function requestJson(url, { method = 'GET', headers, body } = {}) {
  const init = {
    method,
    headers: {
      ...(body != null ? { 'Content-Type': 'application/json' } : {}),
      ...(headers || {}),
    },
    ...(body != null ? { body: JSON.stringify(body) } : {}),
  };

  let res;
  try {
    res = await fetch(url, init);
  } catch (err) {
    const message = (err && typeof err.message === 'string' && err.message) || 'Network request failed';
    throw new ApiError(message, {
      status: 0,
      code: 'NETWORK_ERROR',
      details: err,
    });
  }

  const data = await readResponseBody(res);

  if (!res.ok) {
    const fallbackMessage = `Request failed with status ${res.status}`;
    const normalized = normalizeErrorPayload(data, fallbackMessage);

    throw new ApiError(normalized.message, {
      status: res.status,
      code: normalized.code || 'UNKNOWN_ERROR',
      details: normalized.details,
    });
  }

  return data;
}

export async function fetchTodos(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.search) params.set('search', filters.search);

  const query = params.toString();
  return requestJson(`${BASE}${query ? `?${query}` : ''}`, { method: 'GET' });
}

export async function createTodo(data) {
  return requestJson(BASE, { method: 'POST', body: data });
}

export async function updateTodo(id, data) {
  return requestJson(`${BASE}/${id}`, { method: 'PUT', body: data });
}

export async function deleteTodo(id) {
  return requestJson(`${BASE}/${id}`, { method: 'DELETE' });
}

export async function reorderTodos(orderedIds) {
  return requestJson(`${BASE}/reorder`, {
    method: 'PUT',
    body: { orderedIds },
  });
}