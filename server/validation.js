// E2 (TMSDLC-7 / TMSDLC-8 / TMSDLC-28): validation + normalization rules.
const { HttpError } = require('./errors');

const PRIORITIES = ['low', 'medium', 'high'];
const BODY_FIELDS = ['title', 'completed', 'category', 'priority'];
const QUERY_FIELDS = ['category', 'priority', 'search'];

function fail(fields) {
  throw new HttpError(400, 'Validation failed', { fields });
}

function ensureObject(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }
}

function rejectUnknown(obj, allowed, what) {
  const unknown = Object.keys(obj).filter((k) => !allowed.includes(k));
  if (unknown.length) {
    throw new HttpError(400, `Unknown ${what}`, { unknownFields: unknown });
  }
}

function normTitle(v) {
  if (typeof v !== 'string' || !v.trim()) return { error: 'Title is required' };
  return { value: v.trim() };
}

function normCategory(v) {
  if (typeof v !== 'string') return { error: 'Category must be a string' };
  return { value: v.trim() };
}

function normPriority(v) {
  if (typeof v !== 'string') return { error: 'Priority must be a string' };
  const p = v.trim().toLowerCase();
  if (!PRIORITIES.includes(p)) return { error: 'Priority must be one of: low, medium, high' };
  return { value: p };
}

function normCompleted(v) {
  if (v === true || v === 1) return { value: 1 };
  if (v === false || v === 0) return { value: 0 };
  return { error: 'Completed must be a boolean or 0/1' };
}

// Returns normalized fields. On create, title is required and defaults apply.
function validateWrite(body, { create }) {
  ensureObject(body);
  rejectUnknown(body, BODY_FIELDS, 'body fields');
  const fields = {};
  const out = {};
  const rules = { title: normTitle, completed: normCompleted, category: normCategory, priority: normPriority };

  for (const key of BODY_FIELDS) {
    if (body[key] === undefined) continue;
    const r = rules[key](body[key]);
    if (r.error) fields[key] = r.error;
    else out[key] = r.value;
  }
  if (create && body.title === undefined) fields.title = 'Title is required';
  if (!create && body.title === undefined && Object.keys(out).length === 0 && !Object.keys(fields).length) {
    fail({ body: 'At least one field is required' });
  }
  if (Object.keys(fields).length) fail(fields);

  if (create) {
    if (out.category === undefined) out.category = '';
    if (out.priority === undefined) out.priority = 'medium';
    if (out.completed === undefined) out.completed = 0;
  }
  return out;
}

function validateId(raw) {
  if (!/^[1-9]\d*$/.test(String(raw))) {
    throw new HttpError(400, 'Invalid todo id', { fields: { id: 'Id must be a positive integer' } });
  }
  return Number(raw);
}

// Empty-string query values are treated as unset.
function validateQuery(query) {
  rejectUnknown(query, QUERY_FIELDS, 'query parameters');
  const out = {};
  const fields = {};
  for (const key of QUERY_FIELDS) {
    const v = query[key];
    if (v === undefined) continue;
    if (typeof v !== 'string') {
      fields[key] = `${key} must be a single string`;
      continue;
    }
    const t = v.trim();
    if (t === '') continue;
    if (key === 'priority') {
      const r = normPriority(t);
      if (r.error) fields.priority = r.error;
      else out.priority = r.value;
    } else {
      out[key] = t;
    }
  }
  if (Object.keys(fields).length) fail(fields);
  return out;
}

module.exports = { validateWrite, validateId, validateQuery, ensureObject, rejectUnknown, PRIORITIES };
