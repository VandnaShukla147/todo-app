# Architecture

Execution `ba21efdf-8da1-4e77-8b94-c5036c75c2fd` of TaskManager_Agentic_SDLC. Source: CodeMie platform (read-only).

State records in this report: architecture_output [Succeeded]

## architecture_output

| Field | Value |
|---|---|
| Sequence in execution | 3 |
| Status | Succeeded |
| Started | 2026-12-02 18:58:13 UTC |
| Completed | 2026-12-02 19:00:25 UTC |
| Duration | 2m 12s |
| Wait before start | 6s |
| Preceded by | planning_output |

**Handoff received:** Planning and Jira backlog, status COMPLETE, open_issues none.

**Handoff produced:**

```
=== HANDOFF ===
stage: Architecture and design
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3 (carried from Planning; NOT_VERIFIED here), TMSDLC-4 (carried; NOT_VERIFIED), TMSDLC-7 (carried; NOT_VERIFIED), TMSDLC-8 (carried; NOT_VERIFIED), TMSDLC-10 (carried; NOT_VERIFIED), TMSDLC-13 (carried; NOT_VERIFIED), TMSDLC-26 (carried; NOT_VERIFIED), TMSDLC-27 (carried; NOT_VERIFIED), TMSDLC-28 (carried; NOT_VERIFIED), TMSDLC-29 (carried; NOT_VERIFIED), TMSDLC-30 (carried; NOT_VERIFIED)
pr_url: none
confluence: TaskManager Phase 1 - Architecture and Design, page id 884737, https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design
verdict: n/a
artifacts: confluence_page_updated:884737 (version 13); repo_files_read=[server/index.js,server/routes/todos.js,server/db.js,client/src/api/http.js,client/src/components/ErrorBanner.jsx]; repo_tree_snapshot=HUMAN_VISIBLE_IN_RESPONSE
changes_and_decisions: decisions made: none (documented existing contracts; preserved current 400/409 reorder behavior and standardized client-facing error codes as assumption)
test_evidence: NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: Confluence API intermittently errored on one PUT with "fromFormat is null" before succeeding.
approval_required: Human review of Confluence page content for correctness of contracts (error code taxonomy and reorder 400/409 semantics).
next_stage_needs: Use Confluence page 884737 as architecture source of truth; implement Phase 1 changes on branch run/phase1-clean without altering success payload shapes.
=== END HANDOFF ===
```

**Full output:**

````
HANDOFF RECEIVED: Planning and Jira backlog, status COMPLETE, open_issues none.

## 1. Executive Summary
Phase 1 (Epic **TMSDLC-3**) is a hardening pass that standardizes **API error handling (E1)**, tightens **backend validation & normalization (E2)**, and ensures **safe/atomic reorder (E5)**—with **safety tests** to prevent drift. The design intentionally keeps the existing Express/SQLite/React boundaries and success payload shapes, focusing on predictable failures and testable contracts.

## 2. Inputs Used (what you relied on)
- **BA HANDOFF (Stage 1)**: scope E1/E2/E5 + tests; gaps G1–G4 (dual error path drift, code taxonomy ambiguity, reorder semantics traceability, safety-test mapping).
- **Planning HANDOFF (Stage 2)**: Jira keys reused under epic TMSDLC-3: **TMSDLC-4,7,8,10,13** and tasks **TMSDLC-26..30**.
- **Repository tool reads (this stage)**:
  - `server/index.js`
  - `server/routes/todos.js`
  - `server/db.js`
  - `client/src/api/http.js`
  - `client/src/components/ErrorBanner.jsx`
  - repo tree listing

## 3. Confirmed Facts
- Stack: React+Vite client, Node+Express server, SQLite via `better-sqlite3`, Node test runner, GitHub Actions CI workflow exists.
- Current error envelope already present:
  - global 404 + error middleware in `server/index.js`
  - route-level wrapper `asyncSafe()` + `sendError()` in `server/routes/todos.js`
  - client parses `{error:{...}}` in `client/src/api/http.js` and throws `ApiError`
- Reorder endpoint uses `db.transaction()` and returns `{ success:true, todos, orderedIds }`.
- DB schema is created in `server/db.js` with table `todos` including `sort_order`.

## 4. Assumptions / Open Questions
- Client-visible `error.code` remains constrained to standardized values (BAD_REQUEST, NOT_FOUND, CONFLICT, etc.); internal `VALIDATION_ERROR` stays server-only and maps to `BAD_REQUEST`.
- Reorder semantics remain as implemented: unknown IDs ⇒ 400; missing IDs/partial list ⇒ 409.
- UI continues to display banner-level errors only (no inline field errors) unless later required by story/task acceptance criteria.

## 5. Current Architecture (as-is)
- **Client**: React app calls API via `client/src/api/http.js` (`apiFetch`) and shows errors via `ErrorBanner`.
- **Server**: Express app mounts `/api/todos` router; has global 404 + error-handling middleware.
- **DB**: SQLite file `server/todos.db`; schema bootstrap in `server/db.js`.

## 6. Proposed Architecture (to-be)
### Components
- **Backend**
  - E1: Canonical error envelope contract and consistent mapping across both error mechanisms.
  - E2: Strict validation & normalization for query/body/path params.
  - E5: Reorder remains atomic and rejects invalid/partial reorder requests deterministically.
- **Frontend**
  - Continue throwing `ApiError` and surfacing message via `ErrorBanner`. Optional refinement: specific message for reorder 409 conflicts.
- **Tests**
  - Add/adjust server/client tests to lock down envelope shape, validation rules, and reorder invariants.

### Data Flow
- Requests go through `apiFetch()` → Express routes → SQLite statements.
- On failures: server always returns `{ error: { code, message, details? } }`; client throws `ApiError` and UI renders `ErrorBanner`.

### API Surface (contracts)
- Success responses remain unchanged:
  - GET `/api/todos` → `Todo[]`
  - POST `/api/todos` → `Todo`
  - PUT `/api/todos/:id` → `Todo`
  - DELETE `/api/todos/:id` → `{ success:true }`
  - PUT `/api/todos/reorder` → `{ success:true, todos: Todo[], orderedIds: number[] }`
- **Error envelope (E1)**:
  ```json
  {
    "error": {
      "code": "BAD_REQUEST|NOT_FOUND|CONFLICT|UNAUTHORIZED|FORBIDDEN|UNPROCESSABLE_ENTITY|INTERNAL_SERVER_ERROR|ERROR",
      "message": "string",
      "details": {}
    }
  }
  ```
  - `details` only for 4xx; never for 5xx.
  - Invalid JSON body returns 400 with message “Invalid JSON request body”.

### Data Model
No schema changes in Phase 1. Existing `todos` table fields: `id,title,completed,category,priority,sort_order,created_at`.

## 7. Impact Analysis
### Frontend
- No required UI change beyond consistent error display (already exists via `ErrorBanner`).
- Optional: show a tailored message on reorder conflict (409).

### Backend
- Keep validation helpers and error mapping consistent between route-level wrapper and global middleware; protect with tests.

### Database
- No migrations; reorder updates `sort_order` only.

### DevOps/Infra
- None; CI workflow already present.

### File/Component Impact (confirmed-only)
- Backend: `server/index.js`, `server/routes/todos.js`, `server/db.js`
- Frontend: `client/src/api/http.js`, `client/src/components/ErrorBanner.jsx` (and likely `client/src/App.jsx` for wiring; not read in this stage)
- Tests: `server/routes/__tests__/todos.validation.test.js`, `client/src/api/__tests__/http.test.js`, `client/src/api/__tests__/todos.test.js`

## 8. Dependencies
- Jira: Epic **TMSDLC-3** with stories **TMSDLC-4, TMSDLC-7, TMSDLC-8, TMSDLC-10, TMSDLC-13** and tasks **TMSDLC-26..30**.
- Backend and client contracts must stay aligned (error envelope + codes).

## 9. Risks & Mitigations
- **Dual error mechanisms drift (G1/G2)**: mitigate via contract tests for 404, invalid JSON, validation error, not found, conflict, and 500.
- **Reorder semantics ambiguity (G3)**: mitigate by documenting and asserting 400 vs 409 behaviors in tests.
- **Normalization compatibility**: mitigate by documenting exact normalization and locking it in with tests.

## 10. Implementation Guidance (phasing aligned to plan)
1. E1: lock envelope contract + mappings; ensure both route-level and middleware paths comply.
2. E2: confirm validation/normalization rules and add tests for each.
3. E5: add reorder tests for duplicates/unknown/missing; confirm atomic update invariant.
4. Safety tests: extend server/client suites; add minimal E2E if adopted in TMSDLC-30.

## 11. Validation Checklist
- All non-2xx responses conform to the envelope.
- Unknown query/body keys rejected with 400 and `details.fields`.
- Invalid JSON returns 400 with message “Invalid JSON request body”.
- Reorder:
  - duplicates/malformed IDs → 400
  - unknown IDs → 400 with `details.unknownIds`
  - missing IDs/partial list → 409 with `details.missingIds/expectedCount/receivedCount`
  - no partial updates on failure (atomicity)

## Confluence publication (SD space)
- Page existed and was **updated**: **“TaskManager Phase 1 - Architecture and Design”**
- **Page ID:** 884737 (VERIFIED via Confluence GET)
- **URL:** https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design (VERIFIED via response links)
- Note: An initial Confluence PUT attempt failed with error:
  - `ServiceException: NullPointerException ... because "fromFormat" is null`
  A subsequent PUT succeeded and the final content was verified by reading the page back.

=== HANDOFF ===
stage: Architecture and design
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3 (carried from Planning; NOT_VERIFIED here), TMSDLC-4 (carried; NOT_VERIFIED), TMSDLC-7 (carried; NOT_VERIFIED), TMSDLC-8 (carried; NOT_VERIFIED), TMSDLC-10 (carried; NOT_VERIFIED), TMSDLC-13 (carried; NOT_VERIFIED), TMSDLC-26 (carried; NOT_VERIFIED), TMSDLC-27 (carried; NOT_VERIFIED), TMSDLC-28 (carried; NOT_VERIFIED), TMSDLC-29 (carried; NOT_VERIFIED), TMSDLC-30 (carried; NOT_VERIFIED)
pr_url: none
confluence: TaskManager Phase 1 - Architecture and Design, page id 884737, https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design
verdict: n/a
artifacts: confluence_page_updated:884737 (version 13); repo_files_read=[server/index.js,server/routes/todos.js,server/db.js,client/src/api/http.js,client/src/components/ErrorBanner.jsx]; repo_tree_snapshot=HUMAN_VISIBLE_IN_RESPONSE
changes_and_decisions: decisions made: none (documented existing contracts; preserved current 400/409 reorder behavior and standardized client-facing error codes as assumption)
test_evidence: NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: Confluence API intermittently errored on one PUT with "fromFormat is null" before succeeding.
approval_required: Human review of Confluence page content for correctness of contracts (error code taxonomy and reorder 400/409 semantics).
next_stage_needs: Use Confluence page 884737 as architecture source of truth; implement Phase 1 changes on branch run/phase1-clean without altering success payload shapes.
=== END HANDOFF ===
````
