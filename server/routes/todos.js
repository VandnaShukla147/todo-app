const express = require('express');
const db = require('../db');

const router = express.Router();

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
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

function normalizePriority(value) {
  const str = toTrimmedString(value);
  if (!str) return undefined;
  const normalized = str.toLowerCase();
  if (!VALID_PRIORITIES.has(normalized)) {
    throw new HttpError(400, 'Invalid priority', { allowed: Array.from(VALID_PRIORITIES) });
  }
  return normalized;
}

function parseIdParam(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n <= 0) {
    throw new HttpError(400, 'Invalid id');
  }
  return n;
}

function normalizeCompleted(value) {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') {
    if (value === 0 || value === 1) return value;
    throw new HttpError(400, 'Invalid completed value');
  }
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === '1') return 1;
    if (v === 'false' || v === '0') return 0;
    throw new HttpError(400, 'Invalid completed value');
  }
  throw new HttpError(400, 'Invalid completed value');
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function validateAllowedFields(body, allowed) {
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'Request body must be an object');
  }
  const unknown = Object.keys(body).filter((k) => !allowed.includes(k));
  if (unknown.length) {
    throw new HttpError(400, 'Unknown fields in request body', { unknown });
  }
}

function getTodoOr404(id) {
  const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  if (!todo) throw new HttpError(404, 'Todo not found');
  return todo;
}

// GET /api/todos - list with optional filters
router.get('/', (req, res, next) => {
  try {
    const category = toTrimmedString(req.query.category);
    const search = toTrimmedString(req.query.search);

    let priority;
    if (req.query.priority !== undefined) {
      if (typeof req.query.priority !== 'string') {
        throw new HttpError(400, 'Invalid priority');
      }
      priority = normalizePriority(req.query.priority);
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
  } catch (err) {
    next(err);
  }
});

// POST /api/todos - create
router.post('/', (req, res, next) => {
  try {
    validateAllowedFields(req.body, ['title', 'category', 'priority']);

    const rawTitle = req.body.title;
    if (typeof rawTitle !== 'string') {
      throw new HttpError(400, 'Title is required');
    }
    const title = rawTitle.trim();
    if (!title) {
      throw new HttpError(400, 'Title is required');
    }

    const category = toTrimmedString(req.body.category) ?? '';
    const priority = req.body.priority === undefined ? 'medium' : normalizePriority(req.body.priority);

    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM todos').get();
    const sort_order = maxOrder.max + 1;

    const result = db
      .prepare('INSERT INTO todos (title, category, priority, sort_order) VALUES (?, ?, ?, ?)')
      .run(title, category, priority, sort_order);

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(todo);
  } catch (err) {
    next(err);
  }
});

// PUT /api/todos/reorder - batch update sort order
router.put('/reorder', (req, res, next) => {
  try {
    validateAllowedFields(req.body, ['orderedIds']);

    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds)) {
      throw new HttpError(400, 'orderedIds array is required');
    }

    const parsedIds = orderedIds.map((id) => {
      const n = typeof id === 'string' ? Number.parseInt(id, 10) : id;
      if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'orderedIds must be positive integers');
      return n;
    });

    const unique = new Set(parsedIds);
    if (unique.size !== parsedIds.length) {
      throw new HttpError(400, 'orderedIds must be unique');
    }

    const currentRows = db.prepare('SELECT id FROM todos').all();
    const currentIds = currentRows.map((r) => r.id);
    const currentSet = new Set(currentIds);

    const missing = currentIds.filter((id) => !unique.has(id));
    const extra = parsedIds.filter((id) => !currentSet.has(id));

    if (missing.length || extra.length || parsedIds.length !== currentIds.length) {
      throw new HttpError(409, 'orderedIds must include all and only existing todo ids', {
        missing,
        extra,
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
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// PUT /api/todos/:id - update
router.put('/:id', (req, res, next) => {
  try {
    validateAllowedFields(req.body, ['title', 'completed', 'category', 'priority']);

    const id = parseIdParam(req.params.id);
    const existing = getTodoOr404(id);

    let title = existing.title;
    if (req.body.title !== undefined) {
      if (typeof req.body.title !== 'string') {
        throw new HttpError(400, 'Invalid title');
      }
      const trimmed = req.body.title.trim();
      if (!trimmed) throw new HttpError(400, 'Title must be non-empty');
      title = trimmed;
    }

    const completed = req.body.completed !== undefined ? normalizeCompleted(req.body.completed) : existing.completed;

    const category =
      req.body.category !== undefined ? (toTrimmedString(req.body.category) ?? '') : existing.category;

    const priority = req.body.priority !== undefined ? normalizePriority(req.body.priority) : existing.priority;

    db.prepare('UPDATE todos SET title = ?, completed = ?, category = ?, priority = ? WHERE id = ?').run(
      title,
      completed,
      category,
      priority,
      id
    );

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    res.json(todo);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/todos/:id - delete
router.delete('/:id', (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    getTodoOr404(id);

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;