const express = require('express');
const db = require('../db');
const { badRequest, notFound } = require('../lib/errors');
const {
  normalizeString,
  normalizePriority,
  validatePriorityIfPresent,
  requireNonEmptyTitle,
  validateTitleIfPresent,
  validateCompletedIfPresent,
  parseTodoId,
  validateOrderedIds,
} = require('../lib/validation');

const router = express.Router();

// GET /api/todos - list with optional filters
router.get('/', (req, res, next) => {
  try {
    const category = normalizeString(req.query.category);
    const priority = normalizePriority(req.query.priority);
    const search = normalizeString(req.query.search);

    validatePriorityIfPresent(priority);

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
    const title = requireNonEmptyTitle(req.body?.title);
    const category = normalizeString(req.body?.category) ?? '';
    const priority = normalizePriority(req.body?.priority) ?? 'medium';

    validatePriorityIfPresent(priority);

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
    const orderedIds = validateOrderedIds(req.body?.orderedIds);

    const allTodos = db.prepare('SELECT id FROM todos ORDER BY id').all();
    const allIds = allTodos.map((t) => t.id);

    const allSet = new Set(allIds);
    const orderedSet = new Set(orderedIds);

    const missing = allIds.filter((id) => !orderedSet.has(id));
    const extra = orderedIds.filter((id) => !allSet.has(id));

    // Full-set required policy: must contain exactly all ids in DB (no missing, no extras)
    if (missing.length > 0 || extra.length > 0) {
      throw badRequest('VALIDATION_ERROR', 'Validation failed', [
        {
          field: 'orderedIds',
          message: 'orderedIds must include exactly all todo ids',
          meta: { missing, extra },
        },
      ]);
    }

    const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
    const batchUpdate = db.transaction((ids) => {
      ids.forEach((id, index) => {
        update.run(index, id);
      });
    });

    batchUpdate(orderedIds);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// PUT /api/todos/:id - update
router.put('/:id', (req, res, next) => {
  try {
    const id = parseTodoId(req.params.id);
    if (!id) {
      throw badRequest('Invalid id', { code: 'VALIDATION_ERROR' });
    }

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw notFound('Todo not found', { code: 'NOT_FOUND' });
    }

    const { title, completed, category, priority } = req.body || {};

    const normalizedTitle = validateTitleIfPresent(title);
    const normalizedCompleted = validateCompletedIfPresent(completed);

    // If provided, normalizedTitle is already trimmed and validated (rejects empty titles).
    const nextTitle = title !== undefined ? normalizedTitle : existing.title;
    const nextCategory = category !== undefined ? normalizeString(category) ?? '' : existing.category;

    let nextPriority = existing.priority;
    if (priority !== undefined) {
      const normalized = normalizePriority(priority);
      validatePriorityIfPresent(normalized);
      nextPriority = normalized ?? existing.priority;
    }

    const nextCompleted = completed !== undefined ? normalizedCompleted : existing.completed;

    db.prepare('UPDATE todos SET title = ?, completed = ?, category = ?, priority = ? WHERE id = ?').run(
      nextTitle,
      nextCompleted,
      nextCategory,
      nextPriority,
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
    const id = parseTodoId(req.params.id);
    if (!id) {
      throw badRequest('Invalid id', { code: 'VALIDATION_ERROR' });
    }

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw notFound('Todo not found', { code: 'NOT_FOUND' });
    }

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
