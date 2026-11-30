const { ApiError } = require('../lib/errors');

function errorHandler(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  const apiError = err instanceof ApiError
    ? err
    : new ApiError(500, 'INTERNAL_ERROR', 'Internal server error');

  const payload = {
    error: {
      code: apiError.code,
      message: apiError.message,
    },
  };

  if (apiError.details !== undefined) {
    payload.error.details = apiError.details;
  }

  res.status(apiError.status).json(payload);
}

module.exports = errorHandler;
