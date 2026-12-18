# Implementation Progress - TaskManager Phase 1 (Epic TMSDLC-3)

Branch: `feature/phase1-e1-e2-e5-vscode` (from `main`)

## Source documents (Confluence space SD)
- Implementation Plan (id 4685825): https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/4685825/TaskManager+Phase+1+-+Implementation+Plan
- Architecture and Design (id 884737): https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design
- Business Requirements Specification: **GAP - never published to Confluence** (the plan states this). Per user instruction, the Implementation Plan, Architecture page and Jira acceptance criteria were treated as authoritative. Jira acceptance criteria were not independently read in this stage.

## Decisions (resolved by recommendation in the Architecture page)
- D2: reorder unknown ids stay 400 (`details.unknownIds`); missing ids 409.
- D3: `created_at` is UTC; documentation updated, no schema migration.
- Repo drift: Architecture assumed `client/src/api/http.js`, `ErrorBanner.jsx`, existing tests and a global error middleware. None existed on `main`, so they were created (minimal, per the same design).
- Plan says "category must be in allowed set"; the Architecture page allows any trimmed string (empty = no category). Architecture followed because the UI uses free-form categories.

## Tasks (plan order)
| Phase | Jira | Status | Changes |
|---|---|---|---|
| 1 E5 reorder | TMSDLC-10, 29 | Done | `server/routes/todos.js` (atomic validate+write in one transaction, duplicate/unknown/missing handling), `DEVELOPMENT.md` |
| 2 E1 errors | TMSDLC-4, 26, 27 | Done | `server/errors.js`, `server/app.js`, `server/index.js`, `client/src/api/http.js`, `client/src/api/todos.js`, `client/src/components/ErrorBanner.*`, `client/src/App.jsx` |
| 3 E2 validation | TMSDLC-7, 8, 28 | Done | `server/validation.js`, `server/routes/todos.js`, `DEVELOPMENT.md` |
| 4 tests | TMSDLC-13, 30 | Done | `server/routes/__tests__/todos.validation.test.js`, `client/src/api/__tests__/{http,todos}.test.js`, `tests/e2e/phase1.spec.js`; `server/db.js` accepts `TODO_DB_PATH` for test DBs |

## Test results (local, executed)
- `npm run test --workspace=server`: 16 passed, 0 failed
- `npm run test --workspace=client`: 7 passed, 0 failed
- `npm run build --workspace=client`: succeeded
- `npx playwright test`: 1 passed using `PW_CHANNEL=msedge` and `PW_CHANNEL=chrome`. Default bundled Chromium is not installed on this machine, so the default run fails to launch (environment issue).
- Not run: drag-and-drop reorder via UI in Playwright (UI reorder covered at API level only).
