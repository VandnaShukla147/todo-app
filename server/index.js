const express = require('express');
const cors = require('cors');
const todosRouter = require('./routes/todos');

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
const STATUS_BY_CODE = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
};

const normalizeError = (err) => {
  const candidateStatus =
    Number.isInteger(err?.status) ? err.status :
    Number.isInteger(err?.statusCode) ? err.statusCode :
    Number.isInteger(err?.httpStatus) ? err.httpStatus :
    STATUS_BY_CODE[err?.code] ?? 500;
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
 * 404 handler after routes (E1).
 * Returns JSON standard error schema.
 */
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
      details: { method: req.method, path: req.originalUrl },
    },
  });
});

/**
 * Express error-handling middleware (E1) for unexpected exceptions.
 * Responds with 500 and standard error schema { error: { code, message } }.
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

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = { app, asyncHandler };