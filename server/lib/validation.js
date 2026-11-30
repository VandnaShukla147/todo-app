function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function parsePositiveInt(value, fieldName) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw httpError(400, `${fieldName} must be a positive integer`);
  }
  return n;
}

function normalizeTitle(title, { required }) {
  if (title === undefined) return undefined;
  const trimmed = String(title).trim();
  if (required && !trimmed) {
    throw httpError(400, 'Title is required');
  }
  if (!required && !trimmed) {
    throw httpError(400, 'Title cannot be empty');
  }
  return trimmed;
}

function normalizeCategory(category) {
  if (category === undefined) return undefined;
  return String(category).trim();
}

const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high']);

function normalizePriority(priority) {
  if (priority === undefined) return undefined;
  const normalized = String(priority).trim().toLowerCase();
  if (!ALLOWED_PRIORITIES.has(normalized)) {
    throw httpError(400, 'Priority must be one of: low, medium, high');
  }
  return normalized;
}

function normalizeCompleted(completed) {
  if (completed === undefined) return undefined;

  if (completed === true || completed === 1) return 1;
  if (completed === false || completed === 0) return 0;

  throw httpError(400, 'completed must be a boolean or 0/1');
}

function validateOrderedIds(orderedIds) {
  if (!Array.isArray(orderedIds)) {
    throw httpError(400, 'orderedIds array is required');
  }

  const ids = orderedIds.map((id) => parsePositiveInt(id, 'orderedIds item'));
  const unique = new Set(ids);
  if (unique.size !== ids.length) {
    throw httpError(400, 'orderedIds must not contain duplicates');
  }

  return ids;
}

module.exports = {
  httpError,
  parsePositiveInt,
  normalizeTitle,
  normalizeCategory,
  normalizePriority,
  normalizeCompleted,
  validateOrderedIds,
  ALLOWED_PRIORITIES,
};
