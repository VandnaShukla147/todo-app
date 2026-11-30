const { badRequest } = require('./httpError');

const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high']);

function normalizeString(value) {
  if (value === undefined || value === null) return value;
  return String(value).trim();
}

function parseBoolean01(value) {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === 1 || value === 0) return value;
  if (value === '1' || value === '0') return value === '1' ? 1 : 0;
  throw badRequest('Invalid request', {
    completed: 'completed must be a boolean',
  });
}

function validatePriority(priority, fieldName = 'priority') {
  if (priority === undefined) return undefined;
  const normalized = normalizeString(priority).toLowerCase();
  if (!ALLOWED_PRIORITIES.has(normalized)) {
    throw badRequest('Invalid request', {
      [fieldName]: `priority must be one of: low, medium, high`,
    });
  }
  return normalized;
}

function validateCreateTodo(body) {
  const title = normalizeString(body && body.title);
  const category = normalizeString(body && body.category);

  if (!title) {
    throw badRequest('Invalid request', { title: 'Title is required' });
  }

  const priority = validatePriority(body && body.priority);

  return {
    title,
    category: category ?? '',
    priority: priority ?? 'medium',
  };
}

function validateUpdateTodo(body) {
  if (!body || typeof body !== 'object') {
    throw badRequest('Invalid request');
  }

  const updated = {};

  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    const title = normalizeString(body.title);
    if (!title) {
      throw badRequest('Invalid request', { title: 'Title is required' });
    }
    updated.title = title;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'category')) {
    updated.category = normalizeString(body.category) ?? '';
  }

  if (Object.prototype.hasOwnProperty.call(body, 'priority')) {
    updated.priority = validatePriority(body.priority);
  }

  if (Object.prototype.hasOwnProperty.call(body, 'completed')) {
    updated.completed = parseBoolean01(body.completed);
  }

  return updated;
}

function validateListQuery(query) {
  const category = normalizeString(query && query.category);
  const search = normalizeString(query && query.search);

  let priority;
  if (query && query.priority !== undefined) {
    priority = validatePriority(query.priority, 'priority');
  }

  return {
    category: category || undefined,
    priority: priority || undefined,
    search: search || undefined,
  };
}

function validateReorderBody(body) {
  if (!body || !Array.isArray(body.orderedIds)) {
    throw badRequest('Invalid request', { orderedIds: 'orderedIds array is required' });
  }

  const orderedIds = body.orderedIds.map((id) => {
    const num = Number(id);
    if (!Number.isInteger(num) || num <= 0) {
      throw badRequest('Invalid request', { orderedIds: 'orderedIds must be an array of positive integers' });
    }
    return num;
  });

  const unique = new Set(orderedIds);
  if (unique.size !== orderedIds.length) {
    throw badRequest('Invalid request', { orderedIds: 'orderedIds must not contain duplicates' });
  }

  return { orderedIds };
}

module.exports = {
  ALLOWED_PRIORITIES,
  validateCreateTodo,
  validateUpdateTodo,
  validateListQuery,
  validateReorderBody,
};
