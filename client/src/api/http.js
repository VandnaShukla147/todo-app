export class ApiError extends Error {
  constructor(message, { status, code, details, url } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

async function safeReadJson(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function apiFetch(url, { method = 'GET', headers, body } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(headers || {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await safeReadJson(res);

  if (!res.ok) {
    const envelope = data && typeof data === 'object' ? data : null;
    const err = envelope?.error;

    const message =
      (err && typeof err.message === 'string' && err.message) ||
      `Request failed with status ${res.status}`;

    throw new ApiError(message, {
      status: res.status,
      code: err?.code,
      details: err?.details,
      url,
    });
  }

  return data;
}
