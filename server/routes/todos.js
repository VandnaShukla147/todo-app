const express = require('express');
const db = require('../db');

const router = express.Router();

class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);

function toTrimmedString(value) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
}

function buildFieldError(fields) {
  return { fields };
}

function assertPlainObject(body) {
  if (body === undefined || body === null) return {};
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Request body must be an object', buildFieldError({ body: 'must be an object' }));
  }
  return body;
}

function normalizePriority(value, fieldName = 'priority') {
  const str = toTrimmedString(value);
  if (!str) return undefined;
  const normalized = str.toLowerCase();
  if (!VALID_PRIORITIES.has(normalized)) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Invalid request',
      buildFieldError({ [fieldName]: `must be one of: ${Array.from(VALID_PRIORITIES).join(', ')}` })
    );
  }
  return normalized;
}

function parseIdParam(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n <= 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ id: 'must be a positive integer' }));
  }
  return n;
}

function normalizeCompleted(value) {
  // Explicit acceptance only:
  // - boolean true/false
  // - number 0/1
  // - string "0"/"1" (common from forms)
  if (value === undefined) return undefined;

  if (typeof value === 'boolean') return value ? 1 : 0;

  if (typeof value === 'number') {
    if (value === 0 || value === 1) return value;
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ completed: 'must be 0 or 1' }));
  }

  if (typeof value === 'string') {
    const v = value.trim();
    if (v === '0') return 0;
    if (v === '1') return 1;
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ completed: 'must be "0" or "1"' }));
  }

  throw new HttpError(
    400,
    'VALIDATION_ERROR',
    'Invalid request',
    buildFieldError({ completed: 'must be a boolean or 0/1' })
  );
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function validateAllowedFields(body, allowed) {
  const obj = assertPlainObject(body);
  const unknown = Object.keys(obj).filter((k) => !allowed.includes(k));
  if (unknown.length) {
    const fields = {};
    unknown.forEach((k) => {
      fields[k] = 'unknown field';
    });
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError(fields));
  }
}

function getTodoOr404(id) {
  const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  if (!todo) throw new HttpError(404, 'NOT_FOUND', 'Todo not found');
  return todo;
}

function sendError(res, err) {
  const status = err instanceof HttpError && Number.isInteger(err.status) ? err.status : 500;
  const code =
    err instanceof HttpError && typeof err.code === 'string'
      ? err.code
      : status === 500
        ? 'INTERNAL_ERROR'
        : 'ERROR';
  const message =
    err instanceof HttpError && typeof err.message === 'string' && err.message.length
      ? err.message
      : status === 500
        ? 'Internal Server Error'
        : 'Error';

  const payload = { error: { code, message } };
  if (err instanceof HttpError && err.details !== undefined) {
    payload.error.details = err.details;
  }
  res.status(status).json(payload);
}

function asyncSafe(handler) {
  return (req, res) => {
    try {
      handler(req, res);
    } catch (err) {
      sendError(res, err);
    }
  };
}

// GET /api/todos - list with optional filters
router.get(
  '/',
  asyncSafe((req, res) => {
    const category = toTrimmedString(req.query.category);
    const search = toTrimmedString(req.query.search);

    let priority;
    if (req.query.priority !== undefined) {
      if (typeof req.query.priority !== 'string') {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ priority: 'must be a string' }));
      }
      priority = normalizePriority(req.query.priority, 'priority');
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

    const rawTitle = body.title;
    if (typeof rawTitle !== 'string') {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ title: 'is required and must be a string' }));
    }
    const title = rawTitle.trim();
    if (!title) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ title: 'must be non-empty' }));
    }

    const category = toTrimmedString(body.category) ?? '';
    const priority = body.priority === undefined ? 'medium' : normalizePriority(body.priority, 'priority');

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

    const { orderedIds } = body;

    if (!Array.isArray(orderedIds)) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Invalid request',
        buildFieldError({ orderedIds: 'is required and must be an array of ids' })
      );
    }

    const parsedIds = orderedIds.map((id, index) => {
      const n = typeof id === 'string' ? Number.parseInt(id, 10) : id;
      if (!Number.isInteger(n) || n <= 0) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Invalid request',
          buildFieldError({ orderedIds: `element at index ${index} must be a positive integer` })
        );
      }
      return n;
    });

    const unique = new Set(parsedIds);
    if (unique.size !== parsedIds.length) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Invalid request',
        buildFieldError({ orderedIds: 'must not contain duplicates' })
      );
    }

    const currentRows = db.prepare('SELECT id FROM todos').all();
    const currentIds = currentRows.map((r) => r.id);
    const currentSet = new Set(currentIds);

    const unknownIds = parsedIds.filter((id) => !currentSet.has(id));
    if (unknownIds.length) {
      throw new HttpError(404, 'NOT_FOUND', 'Todo not found', { unknownIds });
    }

    const missingIds = currentIds.filter((id) => !unique.has(id));
    if (missingIds.length || parsedIds.length !== currentIds.length) {
      throw new HttpError(409, 'CONFLICT', 'orderedIds must include all existing todo ids', {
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
    const existing = getTodoOr404(id);

    let title = existing.title;
    if (body.title !== undefined) {
      if (typeof body.title !== 'string') {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ title: 'must be a string' }));
      }
      const trimmed = body.title.trim();
      if (!trimmed) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', buildFieldError({ title: 'must be non-empty' }));
      }
      title = trimmed;
    }

    const completed = body.completed !== undefined ? normalizeCompleted(body.completed) : existing.completed;

    const category = body.category !== undefined ? (toTrimmedString(body.category) ?? '') : existing.category;

    const priority = body.priority !== undefined ? normalizePriority(body.priority, 'priority') : existing.priority;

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
    getTodoOr404(id);

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  })
);

module.exports = router;