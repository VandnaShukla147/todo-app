class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function createHttpError(status, code, message, details) {
  return new HttpError(status, code, message, details);
}

function isHttpError(err) {
  return Boolean(err && err.name === 'HttpError' && typeof err.status === 'number');
}

function errorEnvelope(err) {
  return {
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'Internal Server Error',
      ...(err.details !== undefined ? { details: err.details } : {}),
    },
  };
}

module.exports = {
  HttpError,
  createHttpError,
  isHttpError,
  errorEnvelope,
};
