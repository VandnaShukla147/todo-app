function errorMiddleware(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  const status = err && err.status ? err.status : 500;

  // Prevent leaking internals unless explicitly intended.
  const message =
    status === 500
      ? 'Internal Server Error'
      : err && err.message
      ? err.message
      : 'Error';

  const payload = {
    error: {
      code: err && err.code ? err.code : status === 500 ? 'INTERNAL_ERROR' : 'ERROR',
      message,
      status,
    },
  };

  if (err && err.details && status >= 400 && status < 500) {
    payload.error.details = err.details;
  }

  res.status(status).json(payload);
}

module.exports = errorMiddleware;
