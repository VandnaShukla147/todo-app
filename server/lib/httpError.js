class HttpError extends Error {
  constructor(status, message, options = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    if (options.code) this.code = options.code;
    if (options.details) this.details = options.details;
  }
}

function badRequest(message, details) {
  return new HttpError(400, message, { code: 'VALIDATION_ERROR', details });
}

function notFound(message) {
  return new HttpError(404, message, { code: 'NOT_FOUND' });
}

module.exports = {
  HttpError,
  badRequest,
  notFound,
};
