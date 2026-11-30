const express = require('express');
const db = require('../db');
const {
  httpError,
  parsePositiveInt,
  normalizeTitle,
  normalizeCategory,
  normalizePriority,
  normalizeCompleted,
  validateOrderedIds,
} = require('../lib/validation');

const router = express.Router();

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
      params.push(`%${String(search)}%`);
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
    const title = normalizeTitle(req.body?.title, { required: true });
    const category = normalizeCategory(req.body?.category) ?? '';
    const priority = normalizePriority(req.body?.priority) ?? 'medium';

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
// Requires orderedIds as unique positive ints matching the full set of existing todo IDs.
router.put('/reorder', (req, res, next) => {
  try {
    const ids = validateOrderedIds(req.body?.orderedIds);

    const existingIds = db.prepare('SELECT id FROM todos ORDER BY id ASC').all().map((r) => r.id);
    if (existingIds.length !== ids.length) {
      throw httpError(400, 'orderedIds must include all todo ids');
    }

    const existingSet = new Set(existingIds);
    for (const id of ids) {
      if (!existingSet.has(id)) {
        throw httpError(400, 'orderedIds must match existing todo ids');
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

// PUT /api/todos/:id - update
router.put('/:id', (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw httpError(404, 'Todo not found');
    }

    const title =
      req.body?.title !== undefined
        ? normalizeTitle(req.body.title, { required: true })
        : existing.title;

    const completed =
      req.body?.completed !== undefined
        ? normalizeCompleted(req.body.completed)
        : existing.completed;

    const category =
      req.body?.category !== undefined ? normalizeCategory(req.body.category) : existing.category;

    const priority =
      req.body?.priority !== undefined ? normalizePriority(req.body.priority) : existing.priority;

    db.prepare('UPDATE todos SET title = ?, completed = ?, category = ?, priority = ? WHERE id = ?')
      .run(title, completed, category, priority, id);

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    res.json(todo);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/todos/:id - delete
router.delete('/:id', (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'id');

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw httpError(404, 'Todo not found');
    }

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
