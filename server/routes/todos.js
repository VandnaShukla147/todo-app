const express = require('express');
const db = require('../db');

const router = express.Router();

const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);

function makeError(code, message, details) {
  const err = new Error(message);
  err.name = 'HttpError';
  err.code = code;
  if (details !== undefined) err.details = details;
  return err;
}

function sendError(res, status, code, message, details) {
  const payload = { error: { code, message } };
  if (details !== undefined) payload.error.details = details;
  res.status(status).json(payload);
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
    throw makeError('VALIDATION_ERROR', 'Invalid request', {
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
    throw makeError('VALIDATION_ERROR', 'Invalid request', {
      fields: { [fieldName]: `must be one of: ${Array.from(VALID_PRIORITIES).join(', ')}` },
    });
  }
}

function coerceCompleted(value) {
  if (value === undefined) return undefined;

  if (typeof value === 'boolean') return value ? 1 : 0;

  if (typeof value === 'number') {
    if (value === 0 || value === 1) return value;
    throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { completed: 'must be 0 or 1' } });
  }

  if (typeof value === 'string') {
    const v = value.trim();
    if (v === '0') return 0;
    if (v === '1') return 1;
    throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { completed: 'must be "0" or "1"' } });
  }

  throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { completed: 'must be a boolean or 0/1' } });
}

function parseIdList(value, fieldName = 'orderedIds') {
  if (!Array.isArray(value)) {
    throw makeError('VALIDATION_ERROR', 'Invalid request', {
      fields: { [fieldName]: 'is required and must be an array of ids' },
    });
  }

  const parsed = value.map((id, index) => {
    const n = typeof id === 'string' ? (/^\d+$/.test(id.trim()) ? Number(id.trim()) : NaN) : id;
    if (!Number.isSafeInteger(n) || n <= 0) {
      throw makeError('VALIDATION_ERROR', 'Invalid request', {
        fields: { [fieldName]: `element at index ${index} must be a positive integer` },
      });
    }
    return n;
  });

  const unique = new Set(parsed);
  if (unique.size !== parsed.length) {
    throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { [fieldName]: 'must not contain duplicates' } });
  }

  return parsed;
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function assertPlainObject(body) {
  if (body === undefined || body === null) return {};
  if (!isPlainObject(body)) {
    throw makeError('VALIDATION_ERROR', 'Request body must be an object', { fields: { body: 'must be an object' } });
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
    throw makeError('VALIDATION_ERROR', 'Invalid request', { fields });
  }
}

function validateAllowedQueryParams(query, allowed) {
  const q = query && typeof query === 'object' ? query : {};
  const unknown = Object.keys(q).filter((k) => !allowed.includes(k));
  if (!unknown.length) return;

  const fields = {};
  unknown.forEach((k) => {
    fields[k] = 'unknown query parameter';
  });

  throw makeError('VALIDATION_ERROR', 'Invalid request', { fields });
}

function parseIdParam(value) {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { id: 'must be a positive integer' } });
  }
  return n;
}

function asyncSafe(handler) {
  return (req, res) => {
    try {
      handler(req, res);
    } catch (err) {
      if (err && err.code === 'VALIDATION_ERROR') {
        return sendError(res, 400, 'BAD_REQUEST', err.message || 'Invalid request', err.details);
      }
      if (err && err.code === 'NOT_FOUND') {
        return sendError(res, 404, 'NOT_FOUND', err.message || 'Not found', err.details);
      }
      if (err && err.code === 'CONFLICT') {
        return sendError(res, 409, 'CONFLICT', err.message || 'Conflict', err.details);
      }
      console.error(err);
      return sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'Internal Server Error');
    }
  };
}

/* GET /api/todos - list with optional filters */
router.get(
  '/',
  asyncSafe((req, res) => {
    validateAllowedQueryParams(req.query, ['category', 'priority', 'search']);

    const category = normalizeCategory(req.query.category);

    if (req.query.search !== undefined && typeof req.query.search !== 'string') {
      throw makeError('VALIDATION_ERROR', 'Invalid request', {
        fields: { search: 'must be a string' },
      });
    }
    const search = normalizeString(req.query.search);

    let priority;
    if (req.query.priority !== undefined) {
      if (typeof req.query.priority !== 'string') {
        throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { priority: 'must be a string' } });
      }
      priority = normalizePriority(req.query.priority);
      // Treat empty string (after trim) as undefined; keep behavior otherwise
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

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      throw makeError('VALIDATION_ERROR', 'Invalid request', {
        fields: { title: 'is required and must be a non-empty string' },
      });
    }

    const category = normalizeCategory(body.category) ?? '';

    const priorityRaw = body.priority === undefined ? 'medium' : body.priority;
    if (typeof priorityRaw !== 'string' || !priorityRaw.trim()) {
      throw makeError('VALIDATION_ERROR', 'Invalid request', {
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

    const parsedIds = parseIdList(body.orderedIds, 'orderedIds');

    const currentRows = db.prepare('SELECT id FROM todos').all();
    const currentIds = currentRows.map((r) => r.id);
    const currentSet = new Set(currentIds);

    const unknownIds = parsedIds.filter((id) => !currentSet.has(id));
    if (unknownIds.length) {
      // Decision: unknown IDs => 400
      throw makeError('VALIDATION_ERROR', 'Invalid request', { unknownIds });
    }

    const parsedSet = new Set(parsedIds);
    const missingIds = currentIds.filter((id) => !parsedSet.has(id));
    if (missingIds.length || parsedIds.length !== currentIds.length) {
      // Keep current behavior: missing IDs => 409
      throw makeError('CONFLICT', 'Reorder must include every existing todo id exactly once', {
        missingIds,
        expectedCount: currentIds.length,
        receivedCount: parsedIds.length,
      });
    }

    const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
    const batchUpdate = db.transaction((ids) => {
      ids.forEach((id, index) => {
        update.run(index, id);
      });
    });

    batchUpdate(parsedIds);

    const todos = db.prepare('SELECT * FROM todos ORDER BY sort_order ASC, created_at DESC').all();
    res.json({ success: true, todos, orderedIds: parsedIds });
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
    if (!existing) throw makeError('NOT_FOUND', 'Todo not found');

    let title = existing.title;
    if (body.title !== undefined) {
      if (typeof body.title !== 'string') {
        throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { title: 'must be a string' } });
      }
      const trimmed = body.title.trim();
      if (!trimmed) {
        throw makeError('VALIDATION_ERROR', 'Invalid request', { fields: { title: 'must be non-empty' } });
      }
      title = trimmed;
    }

    const completed = body.completed !== undefined ? coerceCompleted(body.completed) : existing.completed;

    const category = body.category !== undefined ? (normalizeCategory(body.category) ?? '') : existing.category;

    let priority = existing.priority;
    if (body.priority !== undefined) {
      if (typeof body.priority !== 'string' || !body.priority.trim()) {
        throw makeError('VALIDATION_ERROR', 'Invalid request', {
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
    if (!existing) throw makeError('NOT_FOUND', 'Todo not found');

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  })
);

module.exports = router;