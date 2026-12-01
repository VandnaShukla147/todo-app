# Traceability: Phase 1 acceptance criteria → test scenarios

This maps the produced **BDD scenarios** and **Playwright E2E specs** to acceptance criteria.

> Jira acceptance criteria text is not embedded in the repository. This table uses stable references based on **DEVELOPMENT.md** (approved behavior) and verified implementation handoffs.

## Acceptance Criteria References

### AC-E1 (Standard API errors)
From `DEVELOPMENT.md` section **"Standard API errors"**:
- All API errors use `{ error: { code, message, details? } }`.
- Validation errors return `400 BAD_REQUEST`.
- Missing resources return `404 NOT_FOUND`.
- Reorder conflicts return `409 CONFLICT`.
- Unexpected server errors return a generic `500 INTERNAL_SERVER_ERROR` message.

### AC-E2 (Validation + normalization on write)
From `DEVELOPMENT.md` sections **POST /api/todos** and **PUT /api/todos/:id**:
- `title` required; must not be empty.
- `category` defaults to `""` when omitted; must be string when provided.
- `priority` defaults to `"medium"` when omitted; must be one of `low|medium|high`.

(Implementation evidence also shows priority is normalized to lowercase for casing variants.)

### AC-E5 (Reorder)
From `DEVELOPMENT.md` section **PUT /api/todos/reorder**:
- `orderedIds` must contain every existing todo id exactly once.
- Duplicate or malformed IDs => `400 BAD_REQUEST`.
- Missing IDs => `409 CONFLICT`.
- Transactional/atomic.

> Note: `DEVELOPMENT.md` states unknown IDs return 409, but the implementation returns 400 for unknown IDs.
> Tests here follow the **implementation and server tests** currently in the repo: unknownIds => 400.

## Scenario mapping

| Area | Test artifact | Scenario / test | AC refs | Layer |
|---|---|---|---|---|
| E1 | `tests/bdd/phase1_error_handling.feature` | Unknown query parameter returns 400 with BAD_REQUEST | AC-E1 | API |
| E1 | `tests/bdd/phase1_error_handling.feature` | Repeated query parameter returns 400 with BAD_REQUEST | AC-E1 | API |
| E1 | `tests/bdd/phase1_error_handling.feature` | Invalid JSON request body returns 400 | AC-E1 | API |
| E1 | `tests/bdd/phase1_error_handling.feature` | Unknown route returns 404 | AC-E1 | API |
| E2 | `tests/bdd/phase1_validation_normalization.feature` | Create todo normalizes and defaults inputs | AC-E2 | API |
| E2 | `tests/bdd/phase1_validation_normalization.feature` | Create rejects blank title | AC-E2, AC-E1 | API |
| E2 | `tests/bdd/phase1_validation_normalization.feature` | Create rejects non-string category | AC-E2, AC-E1 | API |
| E2 | `tests/bdd/phase1_validation_normalization.feature` | Create rejects invalid priority | AC-E2, AC-E1 | API |
| E2 | `tests/bdd/phase1_validation_normalization.feature` | Update rejects malformed numeric id | AC-E2, AC-E1 | API |
| E5 | `tests/bdd/phase1_reorder.feature` | Reorder rejects duplicate ids | AC-E5, AC-E1 | API |
| E5 | `tests/bdd/phase1_reorder.feature` | Reorder rejects unknown ids with 400 | AC-E5 (impl), AC-E1 | API |
| E5 | `tests/bdd/phase1_reorder.feature` | Reorder rejects missing ids with 409 | AC-E5, AC-E1 | API |
| E5 | `tests/bdd/phase1_reorder.feature` | Reorder succeeds with full set | AC-E5 | API |
| Safety UI | `tests/playwright/phase1-ui.spec.js` | shows an error banner when API returns BAD_REQUEST | AC-E1 (frontend surfacing), TMSDLC-6 | UI |
| Safety UI | `tests/playwright/phase1-ui.spec.js` | prevents creating blank title | AC-E2 | UI |
| Safety UI | `tests/playwright/phase1-ui.spec.js` | disables reorder when search active | AC-E5 (UI constraint from docs) | UI |
