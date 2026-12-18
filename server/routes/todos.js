const express = require('express');
const db = require('../db');
const { HttpError, asyncSafe } = require('../errors');
const { validateWrite, validateId, validateQuery, ensureObject, rejectUnknown } = require('../validation');

const router = express.Router();

// GET /api/todos - list with optional filters
router.get('/', asyncSafe((req, res) => {
  const { category, priority, search } = validateQuery(req.query);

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

  res.json(db.prepare(sql).all(...params));
}));

// POST /api/todos - create
router.post('/', asyncSafe((req, res) => {
  const { title, category, priority, completed } = validateWrite(req.body, { create: true });

  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM todos').get();
  const sort_order = maxOrder.max + 1;

  const result = db.prepare(
    'INSERT INTO todos (title, completed, category, priority, sort_order) VALUES (?, ?, ?, ?, ?)'
  ).run(title, completed, category, priority, sort_order);

  const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(todo);
}));

// PUT /api/todos/reorder - atomic batch update of sort order (E5, TMSDLC-10/29)
router.put('/reorder', asyncSafe((req, res) => {
  ensureObject(req.body);
  rejectUnknown(req.body, ['orderedIds'], 'body fields');
  const { orderedIds } = req.body;

  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    throw new HttpError(400, 'orderedIds must be a non-empty array');
  }
  if (!orderedIds.every((id) => Number.isInteger(id) && id > 0)) {
    throw new HttpError(400, 'orderedIds must contain positive integers');
  }
  const seen = new Set();
  const duplicateIds = [];
  for (const id of orderedIds) {
    if (seen.has(id) && !duplicateIds.includes(id)) duplicateIds.push(id);
    seen.add(id);
  }
  if (duplicateIds.length) {
    throw new HttpError(400, 'Reorder list contains duplicate ids', { duplicateIds });
  }

  const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
  // Validation against the DB and the writes share one transaction: all or nothing.
  const apply = db.transaction((ids) => {
    const existing = db.prepare('SELECT id FROM todos').all().map((r) => r.id);
    const existingSet = new Set(existing);
    const unknownIds = ids.filter((id) => !existingSet.has(id));
    if (unknownIds.length) {
      throw new HttpError(400, 'Reorder list contains unknown todo ids', { unknownIds });
    }
    const missingIds = existing.filter((id) => !seen.has(id));
    if (missingIds.length) {
      throw new HttpError(409, 'Reorder list is missing todos', {
        missingIds,
        expectedCount: existing.length,
        receivedCount: ids.length,
      });
    }
    ids.forEach((id, index) => update.run(index, id));
  });

  apply(orderedIds);
  const todos = db.prepare('SELECT * FROM todos ORDER BY sort_order ASC, created_at DESC').all();
  res.json({ success: true, orderedIds, todos });
}));

// PUT /api/todos/:id - update
router.put('/:id', asyncSafe((req, res) => {
  const id = validateId(req.params.id);
  const changes = validateWrite(req.body, { create: false });

  const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  if (!existing) throw new HttpError(404, 'Todo not found');

  const updated = { ...existing, ...changes };
  db.prepare(
    'UPDATE todos SET title = ?, completed = ?, category = ?, priority = ? WHERE id = ?'
  ).run(updated.title, updated.completed, updated.category, updated.priority, id);

  res.json(db.prepare('SELECT * FROM todos WHERE id = ?').get(id));
}));

// DELETE /api/todos/:id - delete
router.delete('/:id', asyncSafe((req, res) => {
  const id = validateId(req.params.id);
  const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  if (!existing) throw new HttpError(404, 'Todo not found');

  db.prepare('DELETE FROM todos WHERE id = ?').run(id);
  res.json({ success: true });
}));

module.exports = router;
