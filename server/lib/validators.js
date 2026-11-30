const { ApiError } = require('./apiError');

const PRIORITY_VALUES = ['low', 'medium', 'high'];

function asTrimmedString(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return undefined;
  return value.trim();
}

function normalizePriority(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return undefined;
  return value.trim().toLowerCase();
}

function validateTodoPayload(body, { partial = false } = {}) {
  const details = {};

  // title
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'title')) {
    const t = asTrimmedString(body.title);
    if (!t) details.title = 'Title is required';
  }

  // completed
  if (Object.prototype.hasOwnProperty.call(body, 'completed')) {
    const c = body.completed;
    if (typeof c !== 'boolean') details.completed = 'Completed must be a boolean';
  }

  // category
  if (Object.prototype.hasOwnProperty.call(body, 'category')) {
    const cat = body.category;
    if (typeof cat !== 'string') details.category = 'Category must be a string';
  }

  // priority
  if (Object.prototype.hasOwnProperty.call(body, 'priority')) {
    const p = normalizePriority(body.priority);
    if (!p || !PRIORITY_VALUES.includes(p)) {
      details.priority = `Priority must be one of: ${PRIORITY_VALUES.join(', ')}`;
    }
  }

  if (Object.keys(details).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
}

function normalizeTodoPayload(body, { defaults = false } = {}) {
  const normalized = {};

  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    normalized.title = asTrimmedString(body.title);
  }

  if (Object.prototype.hasOwnProperty.call(body, 'completed')) {
    normalized.completed = body.completed ? 1 : 0;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'category')) {
    normalized.category = body.category.trim();
  } else if (defaults) {
    normalized.category = '';
  }

  if (Object.prototype.hasOwnProperty.call(body, 'priority')) {
    normalized.priority = normalizePriority(body.priority);
  } else if (defaults) {
    normalized.priority = 'medium';
  }

  return normalized;
}

function validateListQuery(query) {
  const details = {};

  if (Object.prototype.hasOwnProperty.call(query, 'category') && query.category !== undefined) {
    if (typeof query.category !== 'string') details.category = 'Category must be a string';
  }

  if (Object.prototype.hasOwnProperty.call(query, 'priority') && query.priority !== undefined) {
    if (typeof query.priority !== 'string') {
      details.priority = 'Priority must be a string';
    } else {
      const p = normalizePriority(query.priority);
      if (!p || !PRIORITY_VALUES.includes(p)) {
        details.priority = `Priority must be one of: ${PRIORITY_VALUES.join(', ')}`;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(query, 'search') && query.search !== undefined) {
    if (typeof query.search !== 'string') {
      details.search = 'Search must be a string';
    } else if (query.search.length > 200) {
      details.search = 'Search is too long (max 200 characters)';
    }
  }

  if (Object.keys(details).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
}

module.exports = {
  PRIORITY_VALUES,
  validateTodoPayload,
  normalizeTodoPayload,
  validateListQuery,
  normalizePriority,
};
