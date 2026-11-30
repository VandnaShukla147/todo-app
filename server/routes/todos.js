const express = require('express');
const db = require('../db');
const { createHttpError } = require('../errors');
const { validate } = require('../validation');

const router = express.Router();

const PRIORITIES = new Set(['low', 'medium', 'high']);

function normalizeOptionalString(value) {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim();
  return str.length ? str : undefined;
}

function normalizePriority(value) {
  const normalized = normalizeOptionalString(value);
  return normalized ? normalized.toLowerCase() : undefined;
}

function toIntegerId(value) {
  const n = Number(value);
  if (!Number.isInteger(n)) return undefined;
  return n;
}

/**
 * GET /api/todos - list with optional filters
 * - category: trimmed string
 * - priority: normalized lowercase (low|medium|high)
 * - search: trimmed string, applied as LIKE %search%
 */
router.get('/', (req, res) => {
  const category = normalizeOptionalString(req.query.category);
  const priority = normalizePriority(req.query.priority);
  const search = normalizeOptionalString(req.query.search);

  validate(() => {
    if (priority !== undefined && !PRIORITIES.has(priority)) {
      throw createHttpError(400, 'Invalid priority');
    }
  });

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
});

// POST /api/todos - create
router.post('/', (req, res) => {
  const title = normalizeOptionalString(req.body?.title);
  const category = normalizeOptionalString(req.body?.category) ?? '';
  const priority = normalizePriority(req.body?.priority) ?? 'medium';

  validate(() => {
    if (!title) {
      throw createHttpError(400, 'Title is required');
    }
    if (!PRIORITIES.has(priority)) {
      throw createHttpError(400, 'Invalid priority');
    }
  });

  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max FROM todos').get();
  const sort_order = maxOrder.max + 1;

  const result = db
    .prepare('INSERT INTO todos (title, category, priority, sort_order) VALUES (?, ?, ?, ?)')
    .run(title, category, priority, sort_order);

  const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(todo);
});

// PUT /api/todos/reorder - batch update sort order
router.put('/reorder', (req, res) => {
  const orderedIds = req.body?.orderedIds;

  validate(() => {
    if (!Array.isArray(orderedIds)) {
      throw createHttpError(400, 'orderedIds array is required');
    }

    const normalized = orderedIds.map(toIntegerId);
    if (normalized.some((id) => id === undefined)) {
      throw createHttpError(400, 'orderedIds must contain only integers');
    }

    const set = new Set(normalized);
    if (set.size !== normalized.length) {
      throw createHttpError(400, 'orderedIds must not contain duplicates');
    }
  });

  const normalizedIds = orderedIds.map((id) => Number(id));

  // Validate all IDs exist before applying updates to keep operation atomic/consistent
  const placeholders = normalizedIds.map(() => '?').join(', ');
  const existingCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM todos WHERE id IN (${placeholders})`)
    .get(...normalizedIds).cnt;

  validate(() => {
    if (existingCount !== normalizedIds.length) {
      throw createHttpError(400, 'One or more todos do not exist');
    }
  });

  const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
  const batchUpdate = db.transaction((ids) => {
    ids.forEach((id, index) => {
      update.run(index, id);
    });
  });

  batchUpdate(normalizedIds);
  res.json({ success: true });
});

// PUT /api/todos/:id - update
router.put('/:id', (req, res) => {
  const id = toIntegerId(req.params.id);

  validate(() => {
    if (id === undefined) {
      throw createHttpError(400, 'Invalid id');
    }
  });

  const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  if (!existing) {
    throw createHttpError(404, 'Todo not found');
  }

  const nextTitleRaw = req.body?.title;
  const nextCategoryRaw = req.body?.category;
  const nextPriorityRaw = req.body?.priority;
  const nextCompletedRaw = req.body?.completed;

  const nextTitle =
    nextTitleRaw !== undefined ? normalizeOptionalString(nextTitleRaw) : existing.title;
  const nextCategory =
    nextCategoryRaw !== undefined ? normalizeOptionalString(nextCategoryRaw) ?? '' : existing.category;
  const nextPriority =
    nextPriorityRaw !== undefined ? normalizePriority(nextPriorityRaw) : existing.priority;

  validate(() => {
    if (nextTitleRaw !== undefined && !nextTitle) {
      throw createHttpError(400, 'Title is required');
    }
    if (nextPriority !== undefined && !PRIORITIES.has(nextPriority)) {
      throw createHttpError(400, 'Invalid priority');
    }
    if (nextCompletedRaw !== undefined && typeof nextCompletedRaw !== 'boolean') {
      throw createHttpError(400, 'completed must be a boolean');
    }
  });

  const updated = {
    title: nextTitle,
    completed: nextCompletedRaw !== undefined ? (nextCompletedRaw ? 1 : 0) : existing.completed,
    category: nextCategory,
    priority: nextPriority,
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
});

// DELETE /api/todos/:id - delete
router.delete('/:id', (req, res) => {
  const id = toIntegerId(req.params.id);

  validate(() => {
    if (id === undefined) {
      throw createHttpError(400, 'Invalid id');
    }
  });

  const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  if (!existing) {
    throw createHttpError(404, 'Todo not found');
  }

  db.prepare('DELETE FROM todos WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
