const express = require('express');
const db = require('../db');
const {
  httpError,
  normalizeTitle,
  normalizeCategory,
  normalizePriority,
  normalizeCompleted,
  parsePositiveInt,
  validateOrderedIds,
} = require('../lib/validation');

const router = express.Router();

/**
 * GET /api/todos - list with optional filters
 */
router.get('/', (req, res, next) => {
  try {
    const category = normalizeCategory(req.query.category);
    const priority = normalizePriority(req.query.priority);
    const searchRaw = req.query.search;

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

    if (searchRaw !== undefined && searchRaw !== null && String(searchRaw).trim() !== '') {
      sql += ' AND title LIKE ?';
      params.push(`%${String(searchRaw)}%`);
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
    const title = normalizeTitle(req.body?.title);
    if (title === undefined || title === null || title === '') {
      throw httpError(400, 'Title is required');
    }

    const category = normalizeCategory(req.body?.category);
    const priority = normalizePriority(req.body?.priority);

    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM todos').get();
    const sort_order = Number(maxOrder?.max || 0) + 1;

    const result = db
      .prepare('INSERT INTO todos (title, category, priority, sort_order) VALUES (?, ?, ?, ?)')
      .run(title, category, priority, sort_order);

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
    const { orderedIds } = req.body || {};
    validateOrderedIds(orderedIds);

    const existingIds = db
      .prepare('SELECT id FROM todos ORDER BY id ASC')
      .all()
      .map((r) => r.id);

    const ids = orderedIds.map((v) => parsePositiveInt(v, 'orderedIds'));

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

    const apply = db.transaction((ordered) => {
      ordered.forEach((id, index) => {
        update.run(index, id);
      });
    });

    apply(ids);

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
    const id = parsePositiveInt(req.params.id, 'id');

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw httpError(404, 'Todo not found');
    }

    const hasTitle = Object.prototype.hasOwnProperty.call(req.body || {}, 'title');
    const hasCompleted = Object.prototype.hasOwnProperty.call(req.body || {}, 'completed');
    const hasCategory = Object.prototype.hasOwnProperty.call(req.body || {}, 'category');
    const hasPriority = Object.prototype.hasOwnProperty.call(req.body || {}, 'priority');

    const nextTitle = hasTitle ? normalizeTitle(req.body.title) : existing.title;
    if (hasTitle && (!nextTitle || String(nextTitle).trim() === '')) {
      throw httpError(400, 'Title cannot be empty');
    }

    const nextCompleted = hasCompleted ? normalizeCompleted(req.body.completed) : existing.completed;
    const nextCategory = hasCategory ? normalizeCategory(req.body.category) : existing.category;
    const nextPriority = hasPriority ? normalizePriority(req.body.priority) : existing.priority;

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