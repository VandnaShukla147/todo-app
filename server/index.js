const express = require('express');
const cors = require('cors');
const todosRouter = require('./routes/todos');
const { HttpError, isHttpError } = require('./lib/httpError');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

/**
 * Async error wrapper to forward promise rejections to Express error middleware.
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Normalize various error shapes into a consistent API response.
 * Standard schema:
 * { error: { code, message, details? } }
 */
const normalizeError = (err) => {
  // Prefer HttpError mapping when available
  if (isHttpError && isHttpError(err)) {
    const status = Number.isInteger(err.status) ? err.status : 500;
    const safeStatus = status >= 400 && status <= 599 ? status : 500;

    const code =
      typeof err.code === 'string' && err.code.trim()
        ? err.code
        : safeStatus === 404
          ? 'NOT_FOUND'
          : safeStatus === 400
            ? 'BAD_REQUEST'
            : safeStatus === 401
              ? 'UNAUTHORIZED'
              : safeStatus === 403
                ? 'FORBIDDEN'
                : safeStatus === 409
                  ? 'CONFLICT'
                  : safeStatus === 422
                    ? 'UNPROCESSABLE_ENTITY'
                    : safeStatus >= 500
                      ? 'INTERNAL_SERVER_ERROR'
                      : 'ERROR';

    const message =
      safeStatus >= 500
        ? 'Internal Server Error'
        : typeof err.message === 'string' && err.message.trim()
          ? err.message
          : 'Request failed';

    const error = { code, message };
    if (safeStatus < 500 && err.details !== undefined) error.details = err.details;

    return { status: safeStatus, body: { error } };
  }

  const candidateStatus =
    Number.isInteger(err?.status) ? err.status :
    Number.isInteger(err?.statusCode) ? err.statusCode :
    Number.isInteger(err?.httpStatus) ? err.httpStatus :
    500;
  const status = candidateStatus >= 400 && candidateStatus <= 599 ? candidateStatus : 500;

  const standardCodes = new Set([
    'NOT_FOUND',
    'BAD_REQUEST',
    'UNAUTHORIZED',
    'FORBIDDEN',
    'CONFLICT',
    'UNPROCESSABLE_ENTITY',
    'INTERNAL_SERVER_ERROR',
  ]);
  const code = standardCodes.has(err?.code)
    ? err.code
    : status === 404 ? 'NOT_FOUND'
      : status === 400 ? 'BAD_REQUEST'
        : status === 401 ? 'UNAUTHORIZED'
          : status === 403 ? 'FORBIDDEN'
            : status === 409 ? 'CONFLICT'
              : status === 422 ? 'UNPROCESSABLE_ENTITY'
                : status >= 500 ? 'INTERNAL_SERVER_ERROR'
                  : 'ERROR';

  const message = status >= 500
    ? 'Internal Server Error'
    : err?.type === 'entity.parse.failed'
      ? 'Invalid JSON request body'
      : typeof err?.message === 'string' && err.message.trim()
        ? err.message
        : 'Request failed';

  const error = { code, message };
  // Never expose exception details for server-side failures.
  if (status < 500 && err?.details !== undefined) error.details = err.details;

  return { status, body: { error } };
};

app.use('/api/todos', todosRouter);

/**
 * 404 handler after routes.
 * Returns JSON standard error envelope.
 */
app.use((req, res) => {
  const err = new HttpError(404, 'NOT_FOUND', 'Route not found', {
    method: req.method,
    path: req.originalUrl,
  });
  const { status, body } = normalizeError(err);
  res.status(status).json(body);
});

/**
 * Centralized Express error-handling middleware.
 * Responds with standard error envelope { error: { code, message, details? } }.
 */
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  const { status, body } = normalizeError(err);

  // Minimal logging; avoid noisy logs for expected client errors
  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json(body);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = { app, asyncHandler };