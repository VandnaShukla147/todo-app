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
const normalizeError = (err) => {
  const status =
    Number.isInteger(err?.status) ? err.status :
    Number.isInteger(err?.statusCode) ? err.statusCode :
    Number.isInteger(err?.httpStatus) ? err.httpStatus :
    500;

  const code =
    typeof err?.code === 'string' && err.code.trim() ? err.code :
    status === 404 ? 'NOT_FOUND' :
    status === 400 ? 'BAD_REQUEST' :
    status === 401 ? 'UNAUTHORIZED' :
    status === 403 ? 'FORBIDDEN' :
    status === 409 ? 'CONFLICT' :
    status === 422 ? 'UNPROCESSABLE_ENTITY' :
    status >= 500 ? 'INTERNAL_SERVER_ERROR' :
    'ERROR';

  const message =
    typeof err?.message === 'string' && err.message.trim()
      ? err.message
      : status >= 500
        ? 'Internal Server Error'
        : 'Request failed';

  const details = err?.details;
  const error = { code, message };
  if (details !== undefined) error.details = details;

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

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = { app, asyncHandler };