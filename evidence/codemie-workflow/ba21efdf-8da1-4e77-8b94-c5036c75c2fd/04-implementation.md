# Implementation and rework

Execution `ba21efdf-8da1-4e77-8b94-c5036c75c2fd` of TaskManager_Agentic_SDLC. Source: CodeMie platform (read-only).

State records in this report: implementation_output [Succeeded], rework_1 [Succeeded]

## implementation_output

| Field | Value |
|---|---|
| Sequence in execution | 4 |
| Status | Succeeded |
| Started | 2026-12-02 19:00:33 UTC |
| Completed | 2026-12-02 19:03:14 UTC |
| Duration | 2m 40s |
| Wait before start | 8s |
| Preceded by | architecture_output |

**Handoff received:** Architecture and design, status COMPLETE, open_issues Confluence API intermittently errored on one PUT with "fromFormat is null" before succeeding.

**Handoff produced:**

```
=== HANDOFF ===
stage: Implementation
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3 (carried; NOT_VERIFIED), TMSDLC-4 (carried; NOT_VERIFIED), TMSDLC-7 (carried; NOT_VERIFIED), TMSDLC-8 (carried; NOT_VERIFIED), TMSDLC-10 (carried; NOT_VERIFIED), TMSDLC-13 (carried; NOT_VERIFIED), TMSDLC-6 (carried from user input; NOT_VERIFIED)
pr_url: https://github.com/VandnaShukla147/todo-app/pull/7
confluence: TaskManager Phase 1 - Architecture and Design, page id 884737, https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design
verdict: n/a
artifacts: |
  branch_head_sha: fff21c4952cd0ab5ad2cb1fe21f1db9dad784b6d (VERIFIED)
  pr_number: 7 (VERIFIED)
  pr_readback: head=run/phase1-clean@fff21c4952cd0ab5ad2cb1fe21f1db9dad784b6d base=main (VERIFIED)
changes_and_decisions: |
  Files changed/added (verified by GitHub contents API blob SHAs):
  - server/index.js sha=2e67f97104dbc8dc7e8e11d4a9fb68466fef67bd
  - server/routes/todos.js sha=6b391b46dcca13140be7076d379cc1cc8b6122f3
  - client/src/api/http.js sha=1ec513698e9cec785ce2920f80ec007b66a0aaa9
  - client/src/api/todos.js sha=f923f775197b883512a15f71eb7cedcd6b15b5f4
  - client/src/components/ErrorBanner.jsx sha=e68f735879186ff93b16d282075e14ed199a7011
  - client/src/components/ErrorBanner.module.css sha=0d033e063fc10c4f163c7a820fe12d8d21324b87
  - client/src/App.jsx sha=a2990d33f9c86bdec02a129351268e3d529a75fd
test_evidence: |
  NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=server | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run build --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: |
  Safety tests (TMSDLC-13) not implemented yet in this stage; needs follow-up implementation to satisfy Phase 1 fully.
approval_required: none
next_stage_needs: Review PR #7 diff focusing on Phase 1 scope (E1/E2/E5 + frontend error display). Add/adjust safety tests per TMSDLC-13 in next stage; run prescribed commands for evidence.
=== END HANDOFF ===
```

**Full output:**

```
HANDOFF RECEIVED: Architecture and design, status COMPLETE, open_issues Confluence API intermittently errored on one PUT with "fromFormat is null" before succeeding.

## Code written (on branch `run/phase1-clean`)
### Server (E1/E2/E5)
- **E1 Standard error envelope + middleware**
  - Updated `server/index.js` to:
    - handle invalid JSON with `400` and `{ error: { code:'BAD_REQUEST', message:'Invalid JSON request body' } }`
    - return `404` for unknown routes with standard envelope and details `{path, method}`
    - normalize all thrown/next(err) errors into standard envelope
    - export `app` for tests; still `listen()` when run directly
- **E2 Backend validation + normalization**
  - Updated `server/routes/todos.js`:
    - rejects unknown query params on `GET /api/todos` with `400 BAD_REQUEST`
    - trims/normalizes `category/search`, canonicalizes `priority`, validates allowed `priority`
    - validates/normalizes create + update payloads; rejects unknown body keys; validates `id`
    - uses standard error envelope for all failures
- **E5 Safe, atomic reorder**
  - Updated `PUT /api/todos/reorder`:
    - validates `orderedIds` array
    - coerces to positive integers, rejects invalid/duplicates with `400`
    - **unknown ids** => `400` with details `{ unknownIds }` (approved decision)
    - **missing existing ids / partial list** => **keeps current `409` behavior** with details `{ expectedCount, receivedCount, missingIds }` (approved decision)
    - applies updates in a `db.transaction` (atomic) and returns `{ success: true }` (backward compatible)

### Frontend (TMSDLC-6: show API errors)
- Added `client/src/api/http.js` with `apiFetch()` and `ApiError` that parses the standard error envelope and throws typed errors.
- Updated `client/src/api/todos.js` to use `apiFetch()` (so errors propagate instead of silently returning error JSON).
- Added `client/src/components/ErrorBanner.jsx` + CSS module.
- Updated `client/src/App.jsx` to catch API errors from all operations and render `ErrorBanner` with dismiss support.

## Changed files (with verification evidence)
Verified via GitHub contents API reads on `run/phase1-clean`:
- `server/index.js` (blob sha **2e67f97104dbc8dc7e8e11d4a9fb68466fef67bd**) – VERIFIED by tool read
- `server/routes/todos.js` (blob sha **6b391b46dcca13140be7076d379cc1cc8b6122f3**) – VERIFIED by tool read
- `client/src/api/http.js` (blob sha **1ec513698e9cec785ce2920f80ec007b66a0aaa9**) – VERIFIED by tool read
- `client/src/api/todos.js` (blob sha **f923f775197b883512a15f71eb7cedcd6b15b5f4**) – VERIFIED by tool read
- `client/src/components/ErrorBanner.jsx` (blob sha **e68f735879186ff93b16d282075e14ed199a7011**) – VERIFIED by tool read
- `client/src/components/ErrorBanner.module.css` (blob sha **0d033e063fc10c4f163c7a820fe12d8d21324b87**) – VERIFIED by tool read
- `client/src/App.jsx` (blob sha **a2990d33f9c86bdec02a129351268e3d529a75fd**) – VERIFIED by tool read

## PR outcome (required)
- Branch existence + head SHA verified:
  - `run/phase1-clean` exists; branch head SHA **fff21c4952cd0ab5ad2cb1fe21f1db9dad784b6d** (VERIFIED)
- Open PRs for head `run/phase1-clean`: none found (VERIFIED)
- Created PR **#7** (VERIFIED)
- Read-back check (VERIFIED):
  - PR: https://github.com/VandnaShukla147/todo-app/pull/7
  - head ref: `run/phase1-clean`
  - head sha: `fff21c4952cd0ab5ad2cb1fe21f1db9dad784b6d`
  - base ref: `main`

## Test evidence
NOT_EXECUTED (no tool in this stage ran tests):
- `npm ci`
- `npm run test --workspace=server`
- `npm run test --workspace=client`
- `npm run build --workspace=client`
- `npm run test:e2e`

## Local verification (for engineers)
From repo root:
1. `npm ci`
2. `npm run test --workspace=server`
3. `npm run test --workspace=client`
4. `npm run build --workspace=client`
5. Smoke:
   - start server: `npm run dev --workspace=server` (or whatever script exists in `server/package.json`)
   - start client: `npm run dev --workspace=client`
   - try invalid query: `/api/todos?bad=1` → 400 envelope
   - try reorder with unknown id → 400 envelope w/ `details.unknownIds`
   - try reorder missing ids → 409 envelope w/ `details.missingIds`

=== HANDOFF ===
stage: Implementation
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3 (carried; NOT_VERIFIED), TMSDLC-4 (carried; NOT_VERIFIED), TMSDLC-7 (carried; NOT_VERIFIED), TMSDLC-8 (carried; NOT_VERIFIED), TMSDLC-10 (carried; NOT_VERIFIED), TMSDLC-13 (carried; NOT_VERIFIED), TMSDLC-6 (carried from user input; NOT_VERIFIED)
pr_url: https://github.com/VandnaShukla147/todo-app/pull/7
confluence: TaskManager Phase 1 - Architecture and Design, page id 884737, https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design
verdict: n/a
artifacts: |
  branch_head_sha: fff21c4952cd0ab5ad2cb1fe21f1db9dad784b6d (VERIFIED)
  pr_number: 7 (VERIFIED)
  pr_readback: head=run/phase1-clean@fff21c4952cd0ab5ad2cb1fe21f1db9dad784b6d base=main (VERIFIED)
changes_and_decisions: |
  Files changed/added (verified by GitHub contents API blob SHAs):
  - server/index.js sha=2e67f97104dbc8dc7e8e11d4a9fb68466fef67bd
  - server/routes/todos.js sha=6b391b46dcca13140be7076d379cc1cc8b6122f3
  - client/src/api/http.js sha=1ec513698e9cec785ce2920f80ec007b66a0aaa9
  - client/src/api/todos.js sha=f923f775197b883512a15f71eb7cedcd6b15b5f4
  - client/src/components/ErrorBanner.jsx sha=e68f735879186ff93b16d282075e14ed199a7011
  - client/src/components/ErrorBanner.module.css sha=0d033e063fc10c4f163c7a820fe12d8d21324b87
  - client/src/App.jsx sha=a2990d33f9c86bdec02a129351268e3d529a75fd
test_evidence: |
  NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=server | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run build --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: |
  Safety tests (TMSDLC-13) not implemented yet in this stage; needs follow-up implementation to satisfy Phase 1 fully.
approval_required: none
next_stage_needs: Review PR #7 diff focusing on Phase 1 scope (E1/E2/E5 + frontend error display). Add/adjust safety tests per TMSDLC-13 in next stage; run prescribed commands for evidence.
=== END HANDOFF ===
```

## rework_1

| Field | Value |
|---|---|
| Sequence in execution | 6 |
| Status | Succeeded |
| Started | 2026-12-02 19:04:39 UTC |
| Completed | 2026-12-02 19:05:50 UTC |
| Duration | 1m 11s |
| Wait before start | 15s |
| Preceded by | review_output |

**Handoff received:** Code Review, status COMPLETE, open_issues Blocker (router error envelope drift) + Major (POST unknown fields).

**Handoff produced:**

```
=== HANDOFF ===
stage: Implementation Rework 1 (Stage 4R)
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3 (carried; NOT_VERIFIED), TMSDLC-4 (carried; NOT_VERIFIED), TMSDLC-7 (carried; NOT_VERIFIED), TMSDLC-8 (carried; NOT_VERIFIED), TMSDLC-10 (carried; NOT_VERIFIED), TMSDLC-13 (carried; NOT_VERIFIED)
pr_url: https://github.com/VandnaShukla147/todo-app/pull/7
confluence: TaskManager Phase 1 - Architecture and Design, page id 884737, https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design
verdict: n/a
artifacts: |
  pr_comment_url: https://github.com/VandnaShukla147/todo-app/pull/7#issuecomment-7355610021 (VERIFIED)
  branch_head_sha: f7c18f4fd6903e606fcf8fd72778eab2224e8128 (VERIFIED)
changes_and_decisions: |
  Updated (via update_file; verified by GitHub contents API):
  - server/routes/todos.js blob sha=33f6ad52f170b39ac4bcce4f27ec09b957e18cfe (router errors now forwarded to app-level normalizer; POST unknown fields rejected)
  - server/index.js blob sha=f198fb7cbd0a48f0b1cf8f1addf78ce3b68f535f (removed unused raw body capture; preserved JSON parse error envelope)
test_evidence: |
  NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=server | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run build --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: |
  Remaining code review nits about trailing newlines in client files were not addressed in this pass because they were not part of the “fix only those findings” set provided for this rework stage.
approval_required: none
next_stage_needs: |
  Re-review PR #7 focusing on: (1) router errors now normalized only by server/index.js, (2) POST unknown fields rejection. Run tests locally/CI to provide evidence.
=== END HANDOFF ===
```

**Full output:**

```
HANDOFF RECEIVED: Code Review, status COMPLETE, open_issues Blocker (router error envelope drift) + Major (POST unknown fields).

## Fixes applied (only the review findings)

### 1) Blocker — eliminate router-level error envelope drift (E1)
**What changed:** `server/routes/todos.js`
- Removed router-local `sendError()` mapping and the divergent error-normalization behavior by changing `asyncSafe()` to forward errors to `next(err)`.
- Introduced `createHttpError(status, code, message, details)` so routes can throw errors with `err.status`, `err.code`, and optional `err.details`.
- Result: **`server/index.js` is now the single normalizer** for `{ error: { code, message, details? } }`, including “no details for 5xx”.

**Verification:** read-back via GitHub API on branch `run/phase1-clean`  
- https://github.com/VandnaShukla147/todo-app/blob/run/phase1-clean/server/routes/todos.js (sha **33f6ad52f170b39ac4bcce4f27ec09b957e18cfe**) VERIFIED

### 2) Major — POST /api/todos rejects unknown body fields (E2)
**What changed:** `server/routes/todos.js`
- `POST /api/todos` now checks `req.body` keys against allowed list and throws `400 BAD_REQUEST` with `details.fields` listing unknown keys.

(Implemented in same file above; verified by the same read-back.)

### 3) Minor — remove unused rawBody capture (as noted)
**What changed:** `server/index.js`
- Removed unused raw-body `verify` logic (none is present now) while preserving:
  - `express.json()` parsing
  - invalid JSON handler returning `{ error: { code:'BAD_REQUEST', message:'Invalid JSON request body' } }`
  - centralized error middleware + 404 envelope

**Verification:** read-back via GitHub API on branch `run/phase1-clean`  
- https://github.com/VandnaShukla147/todo-app/blob/run/phase1-clean/server/index.js (sha **f198fb7cbd0a48f0b1cf8f1addf78ce3b68f535f**) VERIFIED

## PR update (no new PR opened)
Existing PR still open: https://github.com/VandnaShukla147/todo-app/pull/7 (VERIFIED via tool)
- Added summary comment: https://github.com/VandnaShukla147/todo-app/pull/7#issuecomment-7355610021 (VERIFIED via tool)

## Commit SHAs (head + changed files)
- Branch head commit: **f7c18f4fd6903e606fcf8fd72778eab2224e8128** (VERIFIED via git ref read)
- Changed files (content blob SHAs; commit SHAs per-file not available from repo tools):
  - `server/routes/todos.js` blob sha **33f6ad52f170b39ac4bcce4f27ec09b957e18cfe**
  - `server/index.js` blob sha **f198fb7cbd0a48f0b1cf8f1addf78ce3b68f535f**

## Test evidence
NOT_EXECUTED (no test runner tool available in this stage):
- NOT_EXECUTED: `npm ci`
- NOT_EXECUTED: `npm run test --workspace=server`
- NOT_EXECUTED: `npm run test --workspace=client`
- NOT_EXECUTED: `npm run build --workspace=client`

=== HANDOFF ===
stage: Implementation Rework 1 (Stage 4R)
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3 (carried; NOT_VERIFIED), TMSDLC-4 (carried; NOT_VERIFIED), TMSDLC-7 (carried; NOT_VERIFIED), TMSDLC-8 (carried; NOT_VERIFIED), TMSDLC-10 (carried; NOT_VERIFIED), TMSDLC-13 (carried; NOT_VERIFIED)
pr_url: https://github.com/VandnaShukla147/todo-app/pull/7
confluence: TaskManager Phase 1 - Architecture and Design, page id 884737, https://shuklavandna56.atlassian.net/wiki/spaces/SD/pages/884737/TaskManager+Phase+1+-+Architecture+and+Design
verdict: n/a
artifacts: |
  pr_comment_url: https://github.com/VandnaShukla147/todo-app/pull/7#issuecomment-7355610021 (VERIFIED)
  branch_head_sha: f7c18f4fd6903e606fcf8fd72778eab2224e8128 (VERIFIED)
changes_and_decisions: |
  Updated (via update_file; verified by GitHub contents API):
  - server/routes/todos.js blob sha=33f6ad52f170b39ac4bcce4f27ec09b957e18cfe (router errors now forwarded to app-level normalizer; POST unknown fields rejected)
  - server/index.js blob sha=f198fb7cbd0a48f0b1cf8f1addf78ce3b68f535f (removed unused raw body capture; preserved JSON parse error envelope)
test_evidence: |
  NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=server | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run test --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
  NOT_EXECUTED: npm run build --workspace=client | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: |
  Remaining code review nits about trailing newlines in client files were not addressed in this pass because they were not part of the “fix only those findings” set provided for this rework stage.
approval_required: none
next_stage_needs: |
  Re-review PR #7 focusing on: (1) router errors now normalized only by server/index.js, (2) POST unknown fields rejection. Run tests locally/CI to provide evidence.
=== END HANDOFF ===
```
