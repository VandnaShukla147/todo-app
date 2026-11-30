class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function badRequest(message = 'Bad request', details) {
  return new HttpError(400, 'BAD_REQUEST', message, details);
}

function notFound(message = 'Not found', details) {
  return new HttpError(404, 'NOT_FOUND', message, details);
}

function conflict(message = 'Conflict', details) {
  return new HttpError(409, 'CONFLICT', message, details);
}

module.exports = {
  HttpError,
  badRequest,
  notFound,
  conflict,
};
