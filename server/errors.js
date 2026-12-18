// E1 (TMSDLC-4 / TMSDLC-26): single source of truth for the API error envelope.
// Envelope: { error: { code, message, details? } }
const CODE_BY_STATUS = {
  400: 'BAD_REQUEST',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
};

function codeForStatus(status) {
  if (CODE_BY_STATUS[status]) return CODE_BY_STATUS[status];
  return status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'ERROR';
}

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function sendError(res, status, message, details) {
  const error = { code: codeForStatus(status), message };
  // Never leak details on 5xx.
  if (details !== undefined && status < 500) error.details = details;
  return res.status(status).json({ error });
}

// Wraps a route handler so thrown errors reach the shared error middleware.
const asyncSafe = (fn) => (req, res, next) => {
  try {
    const out = fn(req, res, next);
    if (out && typeof out.catch === 'function') out.catch(next);
  } catch (err) {
    next(err);
  }
};

function notFoundHandler(req, res) {
  sendError(res, 404, 'Route not found');
}

// eslint-disable-next-line no-unused-vars
function errorMiddleware(err, req, res, next) {
  if (err instanceof HttpError) return sendError(res, err.status, err.message, err.details);
  if (err && err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Invalid JSON body');
  }
  if (err && err.status && err.status >= 400 && err.status < 500) {
    return sendError(res, err.status, 'Bad request');
  }
  console.error(err);
  return sendError(res, 500, 'Internal server error');
}

module.exports = { HttpError, sendError, asyncSafe, notFoundHandler, errorMiddleware, codeForStatus };
