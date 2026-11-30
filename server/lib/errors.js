class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

function badRequest(code, message, details) {
  return new ApiError(400, code, message, details);
}

function notFound(code, message, details) {
  return new ApiError(404, code, message, details);
}

module.exports = {
  ApiError,
  badRequest,
  notFound,
};
