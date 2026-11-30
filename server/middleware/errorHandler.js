const { ApiError } = require('../lib/apiError');

/**
 * Express error-handling middleware.
 * Standardizes error responses as:
 * { code: string, message: string, details?: any }
 */
function errorHandler(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  if (err instanceof ApiError) {
    const payload = {
      code: err.code,
      message: err.message,
    };
    if (err.details !== undefined) payload.details = err.details;
    return res.status(err.status).json(payload);
  }

  // Fallback for unhandled errors
  // Do not leak stack traces to clients
  // (but keep them visible in server logs)
  // eslint-disable-next-line no-console
  console.error(err);

  return res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
  });
}

module.exports = {
  errorHandler,
};
