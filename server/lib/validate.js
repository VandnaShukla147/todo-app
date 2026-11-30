const { badRequest } = require('./httpErrors');

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function normalizeOptionalString(v) {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed;
}

function normalizeTitle(v) {
  if (!isNonEmptyString(v)) return null;
  return v.trim();
}

function normalizeCategory(v) {
  const trimmed = normalizeOptionalString(v);
  if (trimmed === undefined) return undefined;
  return trimmed;
}

function normalizePriority(v) {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string') return undefined;
  const p = v.trim().toLowerCase();
  if (!['low', 'medium', 'high'].includes(p)) return null;
  return p;
}

function normalizeCompleted(v) {
  if (v === undefined) return undefined;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return v ? 1 : 0;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (['1', 'true', 'yes', 'y'].includes(s)) return 1;
    if (['0', 'false', 'no', 'n'].includes(s)) return 0;
  }
  return null;
}

function assertValidIdParam(id) {
  const parsed = Number.parseInt(id, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw badRequest('Invalid id parameter', { field: 'id' });
  }
  return parsed;
}

module.exports = {
  normalizeTitle,
  normalizeCategory,
  normalizePriority,
  normalizeCompleted,
  assertValidIdParam,
};
