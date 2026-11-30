async function readResponseBody(res) {
  const text = await res.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorCodeForStatus(status) {
  if (status === 400) return 'BAD_REQUEST';
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 422) return 'UNPROCESSABLE_ENTITY';
  if (status >= 500) return 'INTERNAL_SERVER_ERROR';
  return 'ERROR';
}

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message || 'API request failed');
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch(path, { method = 'GET', body, headers } = {}) {
  let res;

  try {
    res = await fetch(path, {
      method,
      headers: {
        ...(body != null ? { 'Content-Type': 'application/json' } : {}),
        ...(headers || {}),
      },
      ...(body != null ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    const message = error && typeof error.message === 'string' && error.message
      ? error.message
      : 'Network request failed';
    throw new ApiError(message, {
      status: 0,
      code: 'NETWORK_ERROR',
      details: error,
    });
  }

  const data = await readResponseBody(res);

  if (!res.ok) {
    const payload = data && typeof data === 'object' && data.error && typeof data.error === 'object'
      ? data.error
      : {};
    const message = typeof payload.message === 'string' && payload.message.trim()
      ? payload.message
      : typeof data === 'string' && data.trim()
        ? data.trim()
        : `Request failed with status ${res.status}`;

    throw new ApiError(message, {
      status: res.status,
      code: typeof payload.code === 'string' && payload.code.trim()
        ? payload.code
        : errorCodeForStatus(res.status),
      details: payload.details,
    });
  }

  return data;
}
