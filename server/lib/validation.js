const { badRequest } = require('./errors');

const PRIORITIES = new Set(['low', 'medium', 'high']);

function normalizeString(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return value;
  return value.trim();
}

function normalizePriority(value) {
  const v = normalizeString(value);
  if (v === undefined) return undefined;
  return v.toLowerCase();
}

function parseTodoId(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function normalizeCompleted(value) {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === 0 || value === 1) return value;
  return null;
}

function validatePriority(priority, field = 'priority') {
  if (priority === undefined) return;
  if (!PRIORITIES.has(priority)) {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field, message: 'Priority must be one of: low, medium, high' },
    ]);
  }
}

function validatePriorityIfPresent(priority, field = 'priority') {
  return validatePriority(priority, field);
}

function requireNonEmptyTitle(title, field = 'title') {
  if (title === undefined || title === null || title === '') {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field, message: 'Title is required' },
    ]);
  }
  const t = normalizeString(title);
  if (!t) {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field, message: 'Title is required' },
    ]);
  }
  return t;
}

function validateTitleIfPresent(title, field = 'title') {
  if (title === undefined) return undefined;
  const t = normalizeString(title);
  if (!t) {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field, message: 'Title must not be empty' },
    ]);
  }
  return t;
}

function validateCompletedIfPresent(completed, field = 'completed') {
  if (completed === undefined) return undefined;
  const normalized = normalizeCompleted(completed);
  if (normalized === null) {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field, message: 'Completed must be a boolean or 0/1' },
    ]);
  }
  return normalized;
}

function validateOrderedIds(value) {
  if (!Array.isArray(value)) {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field: 'orderedIds', message: 'orderedIds must be an array of integers' },
    ]);
  }

  const parsed = value.map(parseTodoId);
  if (parsed.some((v) => v === null)) {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field: 'orderedIds', message: 'orderedIds must contain only positive integers' },
    ]);
  }

  const unique = new Set(parsed);
  if (unique.size !== parsed.length) {
    throw badRequest('VALIDATION_ERROR', 'Validation failed', [
      { field: 'orderedIds', message: 'orderedIds must not contain duplicates' },
    ]);
  }

  return parsed;
}

module.exports = {
  PRIORITIES,
  normalizeString,
  normalizePriority,
  parseTodoId,
  validatePriority,
  validatePriorityIfPresent,
  requireNonEmptyTitle,
  validateTitleIfPresent,
  validateCompletedIfPresent,
  validateOrderedIds,
};
