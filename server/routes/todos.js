const express = require('express');
const db = require('../db');
const ApiError = require('../utils/ApiError');

const router = express.Router();

const ALLOWED_PRIORITIES = new Set(['low', 'medium', 'high']);

function normalizeTrimmedString(value) {
  if (value === undefined || value === null) return undefined;
  return String(value).trim();
}

function normalizePriority(value) {
  const trimmed = normalizeTrimmedString(value);
  if (trimmed === undefined || trimmed === '') return undefined;
  return trimmed.toLowerCase();
}

function assertValidPriority(priority) {
  if (priority !== undefined && !ALLOWED_PRIORITIES.has(priority)) {
    throw ApiError.badRequest('Invalid priority. Must be one of: low, medium, high');
  }
}

function parsePositiveInt(value, fieldName) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw ApiError.badRequest(`${fieldName} must be a positive integer`);
  }
  return n;
}

function parseTodoIdParam(idParam) {
  return parsePositiveInt(idParam, 'id');
}

function normalizeCompleted(value) {
  if (value === undefined) return undefined;

  if (typeof value === 'boolean') return value ? 1 : 0;

  if (typeof value === 'number') {
    if (value === 0 || value === 1) return value;
    throw ApiError.badRequest('completed must be 0 or 1');
  }

  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true') return 1;
    if (v === 'false') return 0;
    if (v === '1') return 1;
    if (v === '0') return 0;
    throw ApiError.badRequest('completed must be a boolean or 0/1');
  }

  throw ApiError.badRequest('completed must be a boolean or 0/1');
}

// GET /api/todos - list with optional filters
router.get('/', (req, res, next) => {
  try {
    const category = normalizeTrimmedString(req.query.category);
    const priority = normalizePriority(req.query.priority);
    const search = normalizeTrimmedString(req.query.search);

    assertValidPriority(priority);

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
    const titleRaw = req.body?.title;
    const categoryRaw = req.body?.category;
    const priorityRaw = req.body?.priority;

    const title = normalizeTrimmedString(titleRaw);
    if (!title) {
      throw ApiError.badRequest('Title is required');
    }

    const category = normalizeTrimmedString(categoryRaw) ?? '';
    const priority = normalizePriority(priorityRaw) ?? 'medium';
    assertValidPriority(priority);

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
    const { orderedIds } = req.body || {};

    if (!Array.isArray(orderedIds)) {
      throw ApiError.badRequest('orderedIds array is required');
    }

    const normalizedIds = orderedIds.map((id, idx) => {
      try {
        return parsePositiveInt(id, `orderedIds[${idx}]`);
      } catch (e) {
        throw e;
      }
    });

    const uniqueCount = new Set(normalizedIds).size;
    if (uniqueCount !== normalizedIds.length) {
      throw ApiError.badRequest('orderedIds must contain unique ids');
    }

    const allTodos = db.prepare('SELECT id FROM todos').all();
    const allIds = allTodos.map((t) => t.id);
    const allSet = new Set(allIds);

    // Full-set required policy: must contain exactly all ids in DB (no missing, no extras)
    if (normalizedIds.length !== allIds.length) {
      throw ApiError.badRequest('orderedIds must include all todo ids');
    }

    for (const id of normalizedIds) {
      if (!allSet.has(id)) {
        throw ApiError.badRequest(`Todo id does not exist: ${id}`);
      }
    }

    const update = db.prepare('UPDATE todos SET sort_order = ? WHERE id = ?');
    const batchUpdate = db.transaction((ids) => {
      ids.forEach((id, index) => {
        update.run(index, id);
      });
    });

    batchUpdate(normalizedIds);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// PUT /api/todos/:id - update
router.put('/:id', (req, res, next) => {
  try {
    const id = parseTodoIdParam(req.params.id);
    const { title, completed, category, priority } = req.body || {};

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw ApiError.notFound('Todo not found');
    }

    let nextTitle = existing.title;
    if (title !== undefined) {
      const trimmedTitle = normalizeTrimmedString(title);
      if (!trimmedTitle) {
        throw ApiError.badRequest('Title is required');
      }
      nextTitle = trimmedTitle;
    }

    let nextCategory = existing.category;
    if (category !== undefined) {
      nextCategory = normalizeTrimmedString(category) ?? '';
    }

    let nextPriority = existing.priority;
    if (priority !== undefined) {
      const normalized = normalizePriority(priority);
      if (normalized === undefined) {
        throw ApiError.badRequest('Invalid priority. Must be one of: low, medium, high');
      }
      assertValidPriority(normalized);
      nextPriority = normalized;
    }

    let nextCompleted = existing.completed;
    if (completed !== undefined) {
      nextCompleted = normalizeCompleted(completed);
    }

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
    const id = parseTodoIdParam(req.params.id);

    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    if (!existing) {
      throw ApiError.notFound('Todo not found');
    }

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;