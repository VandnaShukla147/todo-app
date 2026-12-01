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

function errorEnvelope({ code, message, details }) {
  return {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
}

module.exports = {
  HttpError,
  createHttpError,
  isHttpError,
  errorEnvelope,
};