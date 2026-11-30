const express = require('express');
const db = require('../db');
const { validate, normalize } = require('../validation');

const router = express.Router();

/**
 * Ensure id param is a positive integer.
 */
function parseIdParam(req) {
  const raw = req.params.id;
  const id = Number.parseInt(String(raw), 10);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error('Invalid id');
    err.status = 400;
    throw err;
  }
  return id;
}

function normalizePriority(priority) {
  if (priority === undefined || priority === null || priority === '') return undefined;
  const p = String(priority).trim().toLowerCase();
  if (!['low', 'medium', 'high'].includes(p)) {
    const err = new Error('Invalid priority');
    err.status = 400;
    throw err;
  }
  return p;
}

function normalizeCategory(category) {
  if (category === undefined || category === null) return undefined;
  return String(category).trim();
}

function parseCompletedStrict(completed) {
  if (completed === undefined) return undefined;
  if (completed === true) return 1;
  if (completed === false) return 0;
  if (completed === 1) return 1;
  if (completed === 0) return 0;
  if (completed === '1') return 1;
  if (completed === '0') return 0;

  const err = new Error('Invalid completed');
  err.status = 400;
  throw err;
}

// GET /api/todos - list with optional filters
router.get('/', (req, res, next) => {
  const { category, priority, search } = req.query;

  let sql = 'SELECT * FROM todos WHERE 1=1';
  const params = [];

  try {
    const normalizedCategory = normalizeCategory(category);
    const normalizedPriority = normalizePriority(priority);

    if (normalizedCategory) {
      sql += ' AND category = ?';
      params.push(normalizedCategory);
    }
    if (normalizedPriority) {
      sql += ' AND priority = ?';
      params.push(normalizedPriority);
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

/**
 * POST /api/todos - create
 */
router.post('/', (req, res, next) => {
  try {
    const body = normalize.todoCreate(req.body);
    validate.todoCreate(body);

    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM todos').get();
    const sort_order = maxOrder.max + 1;

    const result = db.prepare(
      'INSERT INTO todos (title, category, priority, sort_order) VALUES (?, ?, ?, ?)'
    ).run(body.title, body.category, body.priority, sort_order);

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(todo);
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/todos/reorder - batch update sort order
 * Requires orderedIds as unique positive ints matching the full set of existing todo IDs.
 */
router.put('/reorder', (req, res, next) => {
  try {
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds)) {
      const err = new Error('orderedIds array is required');
      err.status = 400;
      throw err;
    }

    const ids = orderedIds.map((v) => Number.parseInt(String(v), 10));
    if (!ids.every((id) => Number.isInteger(id) && id > 0)) {
      const err = new Error('orderedIds must be positive integers');
      err.status = 400;
      throw err;
    }

    const unique = new Set(ids);
    if (unique.size !== ids.length) {
      const err = new Error('orderedIds must be unique');
      err.status = 400;
      throw err;
    }

    const existingIds = db.prepare('SELECT id FROM todos ORDER BY id ASC').all().map((r) => r.id);
    if (existingIds.length !== ids.length) {
      const err = new Error('orderedIds must include all todo ids');
      err.status = 400;
      throw err;
    }

    const existingSet = new Set(existingIds);
    for (const id of ids) {
      if (!existingSet.has(id)) {
        const err = new Error('orderedIds must match existing todo ids');
        err.status = 400;
        throw err;
      }
    }

    const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
    const batchUpdate = db.transaction((ordered) => {
      ordered.forEach((id, index) => {
        update.run(index, id);
      });
    });

    batchUpdate(ids);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/todos/:id - update
 */
router.put('/:id', (req, res, next) => {
  try {
    const id = parseIdParam(req);
    const { title, completed, category, priority } = req.body;

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      const err = new Error('Todo not found');
      err.status = 404;
      throw err;
    }

    // Enforce non-empty title if provided
    let nextTitle = existing.title;
    if (title !== undefined) {
      const trimmed = String(title).trim();
      if (!trimmed) {
        const err = new Error('Title is required');
        err.status = 400;
        throw err;
      }
      nextTitle = trimmed;
    }

    const nextCompleted = completed !== undefined ? parseCompletedStrict(completed) : existing.completed;

    const nextCategory =
      category !== undefined ? normalizeCategory(category) : existing.category;

    const nextPriority =
      priority !== undefined ? normalizePriority(priority) : existing.priority;

    db.prepare(
      'UPDATE todos SET title = ?, completed = ?, category = ?, priority = ? WHERE id = ?'
    ).run(nextTitle, nextCompleted, nextCategory, nextPriority, id);

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    res.json(todo);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/todos/:id - delete
 */
router.delete('/:id', (req, res, next) => {
  try {
    const id = parseIdParam(req);

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      const err = new Error('Todo not found');
      err.status = 404;
      throw err;
    }

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
