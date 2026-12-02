const express = require('express');
const db = require('../db');

const router = express.Router();

function createHttpError(status, code, message, details) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (details !== undefined) err.details = details;
  return err;
}

function respondWithError(res, err) {
  const status = Number.isInteger(err.status) ? err.status : 500;
  const code = err.code || (status === 500 ? 'INTERNAL' : 'ERROR');
  const payload = {
    error: {
      code,
      message: err.message || 'An unexpected error occurred',
    },
  };
  if (err.details !== undefined) payload.error.details = err.details;
  res.status(status).json(payload);
}

function wrap(handler) {
  return (req, res, next) => {
    try {
      const result = handler(req, res, next);
      if (result && typeof result.then === 'function') {
        result.catch(next);
      }
    } catch (e) {
      next(e);
    }
  };
}

function getUnknownKeys(obj, allowedKeys) {
  const allowed = new Set(allowedKeys);
  return Object.keys(obj || {}).filter((k) => !allowed.has(k));
}

function normalizeTrimmedString(value) {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  return s.length ? s : undefined;
}

function normalizeCategory(value) {
  if (value === undefined || value === null) return undefined;
  return String(value).trim(); // allow empty string
}

function normalizePriority(value) {
  const s = normalizeTrimmedString(value);
  if (s === undefined) return undefined;
  const p = s.toLowerCase();
  if (!['low', 'medium', 'high'].includes(p)) {
    throw createHttpError(400, 'BAD_REQUEST', 'Invalid priority', { field: 'priority', allowed: ['low', 'medium', 'high'] });
  }
  return p;
}

function parsePositiveInt(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function coerceCompleted(value) {
  if (value === undefined) return undefined;
  if (value === true || value === false) return value ? 1 : 0;
  if (value === 1 || value === 0) return value;
  if (typeof value === 'string') {
    const s = value.trim().toLowerCase();
    if (s === '1' || s === 'true') return 1;
    if (s === '0' || s === 'false') return 0;
  }
  throw createHttpError(400, 'BAD_REQUEST', 'Invalid completed value', { field: 'completed', allowed: [true, false, 0, 1] });
}

// GET /api/todos - list with optional filters
router.get(
  '/',
  wrap((req, res) => {
    const allowedQuery = ['category', 'priority', 'search'];
    const unknown = getUnknownKeys(req.query, allowedQuery);
    if (unknown.length) {
      throw createHttpError(400, 'BAD_REQUEST', 'Unknown query parameter(s)', { fields: unknown });
    }

    const category = normalizeTrimmedString(req.query.category);
    const search = normalizeTrimmedString(req.query.search);

    let priority;
    if (req.query.priority !== undefined) {
      priority = normalizePriority(req.query.priority);
    }

    let sql = 'SELECT * FROM todos WHERE 1=1';
    const params = [];

    if (category !== undefined) {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (priority !== undefined) {
      sql += ' AND priority = ?';
      params.push(priority);
    }
    if (search !== undefined) {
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
  wrap((req, res) => {
    const titleRaw = req.body?.title;
    const title = normalizeTrimmedString(titleRaw);
    if (!title) {
      throw createHttpError(400, 'BAD_REQUEST', 'Title is required', { field: 'title' });
    }

    const category = normalizeCategory(req.body?.category ?? '');
    const priorityProvided = normalizeTrimmedString(req.body?.priority);
    const priority = priorityProvided ? normalizePriority(priorityProvided) : 'medium';
    const completed = 0;

    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM todos').get();
    const sort_order = (maxOrder?.max || 0) + 1;

    const result = db
      .prepare('INSERT INTO todos (title, category, priority, completed, sort_order) VALUES (?, ?, ?, ?, ?)')
      .run(title, category ?? '', priority, completed, sort_order);

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(todo);
  })
);

// PUT /api/todos/reorder - batch update sort order
router.put(
  '/reorder',
  wrap((req, res) => {
    const { orderedIds } = req.body || {};
    if (!Array.isArray(orderedIds)) {
      throw createHttpError(400, 'BAD_REQUEST', 'orderedIds array is required', { field: 'orderedIds' });
    }

    const normalizedIds = orderedIds.map((v) => parsePositiveInt(v));
    const invalidIndex = normalizedIds.findIndex((n) => n === null);
    if (invalidIndex !== -1) {
      throw createHttpError(400, 'BAD_REQUEST', 'orderedIds must contain only positive integers', {
        field: 'orderedIds',
        index: invalidIndex,
      });
    }

    const seen = new Set();
    const duplicates = [];
    for (const id of normalizedIds) {
      if (seen.has(id)) duplicates.push(id);
      seen.add(id);
    }
    if (duplicates.length) {
      throw createHttpError(400, 'BAD_REQUEST', 'orderedIds contains duplicates', { duplicates: Array.from(new Set(duplicates)) });
    }

    const existingIds = db.prepare('SELECT id FROM todos').all().map((r) => r.id);
    const existingSet = new Set(existingIds);

    const unknownIds = normalizedIds.filter((id) => !existingSet.has(id));
    if (unknownIds.length) {
      throw createHttpError(400, 'BAD_REQUEST', 'orderedIds contains unknown ids', { unknownIds });
    }

    if (normalizedIds.length !== existingIds.length) {
      const receivedSet = new Set(normalizedIds);
      const missingIds = existingIds.filter((id) => !receivedSet.has(id));
      throw createHttpError(409, 'CONFLICT', 'orderedIds must include all existing todos', {
        expectedCount: existingIds.length,
        receivedCount: normalizedIds.length,
        missingIds,
      });
    }

    const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
    const batchUpdate = db.transaction((ids) => {
      ids.forEach((id, index) => {
        // Keep stable ordering; use 0-based to preserve previous behavior.
        update.run(index, id);
      });
    });

    batchUpdate(normalizedIds);
    res.json({ success: true });
  })
);

// PUT /api/todos/:id - update
router.put(
  '/:id',
  wrap((req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw createHttpError(400, 'BAD_REQUEST', 'Invalid id parameter', { field: 'id' });
    }

    const allowedBody = ['title', 'completed', 'category', 'priority'];
    const unknown = getUnknownKeys(req.body, allowedBody);
    if (unknown.length) {
      throw createHttpError(400, 'BAD_REQUEST', 'Unknown body field(s)', { fields: unknown });
    }

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw createHttpError(404, 'NOT_FOUND', 'Todo not found');
    }

    const updates = {};

    if (Object.prototype.hasOwnProperty.call(req.body, 'title')) {
      const t = normalizeTrimmedString(req.body.title);
      if (!t) {
        throw createHttpError(400, 'BAD_REQUEST', 'Title cannot be empty', { field: 'title' });
      }
      updates.title = t;
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'completed')) {
      updates.completed = coerceCompleted(req.body.completed);
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'category')) {
      // allow '' after trim
      updates.category = normalizeCategory(req.body.category) ?? '';
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'priority')) {
      const pRaw = normalizeTrimmedString(req.body.priority);
      if (pRaw === undefined) {
        throw createHttpError(400, 'BAD_REQUEST', 'Priority cannot be empty', { field: 'priority', allowed: ['low', 'medium', 'high'] });
      }
      updates.priority = normalizePriority(pRaw);
    }

    const updated = {
      title: updates.title !== undefined ? updates.title : existing.title,
      completed: updates.completed !== undefined ? updates.completed : existing.completed,
      category: updates.category !== undefined ? updates.category : existing.category,
      priority: updates.priority !== undefined ? updates.priority : existing.priority,
    };

    db.prepare('UPDATE todos SET title = ?, completed = ?, category = ?, priority = ? WHERE id = ?').run(
      updated.title,
      updated.completed,
      updated.category,
      updated.priority,
      id
    );

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    res.json(todo);
  })
);

// DELETE /api/todos/:id - delete
router.delete(
  '/:id',
  wrap((req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      throw createHttpError(400, 'BAD_REQUEST', 'Invalid id parameter', { field: 'id' });
    }

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw createHttpError(404, 'NOT_FOUND', 'Todo not found');
    }

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  })
);

// Router-level error handler to enforce envelope
router.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  respondWithError(res, err);
});

module.exports = router;