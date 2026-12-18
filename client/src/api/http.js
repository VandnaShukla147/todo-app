// E1 (TMSDLC-27): single fetch wrapper that maps the API error envelope to ApiError.
export class ApiError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch(url, options) {
  let res;
  try {
    res = await fetch(url, options);
  } catch {
    throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: 'Unable to reach the server' });
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const e = data && data.error;
    if (e && typeof e === 'object') {
      throw new ApiError({ status: res.status, code: e.code || 'ERROR', message: e.message || 'Request failed', details: e.details });
    }
    throw new ApiError({
      status: res.status,
      code: res.status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'ERROR',
      message: typeof e === 'string' ? e : 'Request failed',
    });
  }
  return data;
}

// Builds a user-friendly message from an error.
export function describeError(err) {
  if (!(err instanceof ApiError)) return 'Something went wrong';
  const fields = err.details && err.details.fields;
  if (fields && typeof fields === 'object') {
    const msgs = Object.values(fields);
    if (msgs.length) return msgs.join('; ');
  }
  if (err.status === 409) return 'The list changed elsewhere. Please refresh and try again.';
  return err.message;
}
