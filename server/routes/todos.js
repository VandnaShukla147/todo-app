const express = require('express');
const db = require('../db');

const router = express.Router();

const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);

class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

function httpError(status, code, message, details) {
  return new HttpError(status, code, message, details);
}

function normalizeString(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
}

function normalizeCategory(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') {
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
      fields: { category: 'must be a string' },
    });
  }
  return value.trim();
}

function normalizePriority(value) {
  const str = normalizeString(value);
  if (!str) return undefined;
  return str.toLowerCase();
}

function validatePriority(priority, fieldName = 'priority') {
  if (priority === undefined) return;
  if (!VALID_PRIORITIES.has(priority)) {
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
      fields: { [fieldName]: `must be one of: ${Array.from(VALID_PRIORITIES).join(', ')}` },
    });
  }
}

function coerceCompleted(value) {
  if (value === undefined) return undefined;

  if (typeof value === 'boolean') return value ? 1 : 0;

  if (typeof value === 'number') {
    if (value === 0 || value === 1) return value;
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { completed: 'must be 0 or 1' } });
  }

  if (typeof value === 'string') {
    const v = value.trim();
    if (v === '0') return 0;
    if (v === '1') return 1;
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { completed: 'must be "0" or "1"' } });
  }

  throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { completed: 'must be a boolean or 0/1' } });
}

function parseNonEmptyUniquePositiveIntIdList(value, fieldName = 'orderedIds') {
  if (!Array.isArray(value) || value.length === 0) {
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
      fields: { [fieldName]: 'is required and must be a non-empty array of ids' },
    });
  }

  const parsed = value.map((id, index) => {
    const n =
      typeof id === 'string' ? (/^\d+$/.test(id.trim()) ? Number(id.trim()) : NaN) : typeof id === 'number' ? id : NaN;

    if (!Number.isSafeInteger(n) || n <= 0) {
      throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
        fields: { [fieldName]: `element at index ${index} must be a positive integer` },
      });
    }
    return n;
  });

  const unique = new Set(parsed);
  if (unique.size !== parsed.length) {
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { [fieldName]: 'must not contain duplicates' } });
  }

  return parsed;
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function assertPlainObject(body) {
  if (body === undefined || body === null) return {};
  if (!isPlainObject(body)) {
    throw httpError(400, 'BAD_REQUEST', 'Request body must be an object', { fields: { body: 'must be an object' } });
  }
  return body;
}

function validateAllowedFields(body, allowed) {
  const obj = assertPlainObject(body);
  const unknown = Object.keys(obj).filter((k) => !allowed.includes(k));
  if (unknown.length) {
    const fields = {};
    unknown.forEach((k) => {
      fields[k] = 'unknown field';
    });
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields });
  }
}

function parseIdParam(value) {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { id: 'must be a positive integer' } });
  }
  return n;
}

function asyncSafe(handler) {
  return (req, res, next) => {
    try {
      const ret = handler(req, res, next);
      if (ret && typeof ret.then === 'function') ret.catch(next);
    } catch (err) {
      next(err);
    }
  };
}

/* GET /api/todos - list with optional filters */
router.get(
  '/',
  asyncSafe((req, res) => {
    const category = normalizeCategory(req.query.category);

    if (req.query.search !== undefined && typeof req.query.search !== 'string') {
      throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
        fields: { search: 'must be a string' },
      });
    }
    const search = normalizeString(req.query.search);

    let priority;
    if (req.query.priority !== undefined) {
      if (typeof req.query.priority !== 'string') {
        throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { priority: 'must be a string' } });
      }
      priority = normalizePriority(req.query.priority);
      if (priority !== undefined) validatePriority(priority, 'priority');
    }

    let sql = 'SELECT * FROM todos WHERE 1=1';
    const params = [];

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (priority) {
      sql += ' AND priority = ?';
      params.push(priority);
    }
    if (search) {
      sql += ' AND title LIKE ?';
      params.push(`%${search}%`);
    }

    sql += ' ORDER BY sort_order ASC, created_at DESC';

    const todos = db.prepare(sql).all(...params);
    res.json(todos);
  })
);

// POST /api/todos - create
router.post(
  '/',
  asyncSafe((req, res) => {
    validateAllowedFields(req.body, ['title', 'category', 'priority']);
    const body = assertPlainObject(req.body);

    if (typeof body.title !== 'string') {
      throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
        fields: { title: 'is required and must be a non-empty string' },
      });
    }
    const title = body.title.trim();
    if (!title) {
      throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
        fields: { title: 'is required and must be a non-empty string' },
      });
    }

    const category = normalizeCategory(body.category) ?? '';

    const priorityRaw = body.priority === undefined ? 'medium' : body.priority;
    if (typeof priorityRaw !== 'string' || !priorityRaw.trim()) {
      throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
        fields: { priority: 'must be one of: low, medium, high' },
      });
    }
    const priority = normalizePriority(priorityRaw);
    validatePriority(priority, 'priority');

    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM todos').get();
    const sort_order = maxOrder.max + 1;

    const result = db
      .prepare('INSERT INTO todos (title, category, priority, sort_order) VALUES (?, ?, ?, ?)')
      .run(title, category, priority, sort_order);

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(todo);
  })
);

// PUT /api/todos/reorder - batch update sort order
router.put(
  '/reorder',
  asyncSafe((req, res) => {
    validateAllowedFields(req.body, ['orderedIds']);
    const body = assertPlainObject(req.body);

    const parsedIds = parseNonEmptyUniquePositiveIntIdList(body.orderedIds, 'orderedIds');

    const currentRows = db.prepare('SELECT id FROM todos').all();
    const currentIds = currentRows.map((r) => r.id);
    const currentSet = new Set(currentIds);

    const unknownIds = parsedIds.filter((id) => !currentSet.has(id));
    if (unknownIds.length) {
      throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
        fields: { orderedIds: 'contains unknown todo ids' },
        unknownIds,
      });
    }

    const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
    const batchUpdate = db.transaction((ids) => {
      ids.forEach((id, index) => {
        update.run(index, id);
      });
    });

    batchUpdate(parsedIds);

    res.json({ success: true });
  })
);

// PUT /api/todos/:id - update
router.put(
  '/:id',
  asyncSafe((req, res) => {
    validateAllowedFields(req.body, ['title', 'completed', 'category', 'priority']);
    const body = assertPlainObject(req.body);

    const id = parseIdParam(req.params.id);
    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) throw httpError(404, 'NOT_FOUND', 'Todo not found');

    let title = existing.title;
    if (body.title !== undefined) {
      if (typeof body.title !== 'string') {
        throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { title: 'must be a string' } });
      }
      const trimmed = body.title.trim();
      if (!trimmed) {
        throw httpError(400, 'BAD_REQUEST', 'Invalid request', { fields: { title: 'must be non-empty' } });
      }
      title = trimmed;
    }

    const completed = body.completed !== undefined ? coerceCompleted(body.completed) : existing.completed;

    const category = body.category !== undefined ? (normalizeCategory(body.category) ?? '') : existing.category;

    let priority = existing.priority;
    if (body.priority !== undefined) {
      if (typeof body.priority !== 'string' || !body.priority.trim()) {
        throw httpError(400, 'BAD_REQUEST', 'Invalid request', {
          fields: { priority: 'must be one of: low, medium, high' },
        });
      }
      priority = normalizePriority(body.priority);
      validatePriority(priority, 'priority');
    }

    db.prepare('UPDATE todos SET title = ?, completed = ?, category = ?, priority = ? WHERE id = ?').run(
      title,
      completed,
      category,
      priority,
      id
    );

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    res.json(todo);
  })
);

// DELETE /api/todos/:id - delete
router.delete(
  '/:id',
  asyncSafe((req, res) => {
    const id = parseIdParam(req.params.id);
    const existing = db.prepare('SELECT id FROM todos WHERE id = ?').get(id);
    if (!existing) throw httpError(404, 'NOT_FOUND', 'Todo not found');

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  })
);

// Centralized error middleware (standard envelope)
router.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err && err.name === 'HttpError') {
    const payload = { error: { code: err.code, message: err.message } };
    if (err.details !== undefined) payload.error.details = err.details;
    return res.status(err.status || 500).json(payload);
  }

  console.error(err);
  return res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal Server Error' } });
});

module.exports = router;