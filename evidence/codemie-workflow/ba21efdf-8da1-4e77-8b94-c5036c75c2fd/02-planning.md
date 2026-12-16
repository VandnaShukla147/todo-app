# Planning

Execution `ba21efdf-8da1-4e77-8b94-c5036c75c2fd` of TaskManager_Agentic_SDLC. Source: CodeMie platform (read-only).

State records in this report: planning_output [Succeeded]

## planning_output

| Field | Value |
|---|---|
| Sequence in execution | 2 |
| Status | Succeeded |
| Started | 2026-12-02 18:57:14 UTC |
| Completed | 2026-12-02 18:58:08 UTC |
| Duration | 54s |
| Wait before start | 9s |
| Preceded by | ba_analysis |

**Handoff received:** BA analysis, status COMPLETE, open_issues none.

**Handoff produced:**

```
=== HANDOFF ===
stage: Planning and Jira backlog
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3(reused), TMSDLC-4(reused), TMSDLC-7(reused), TMSDLC-8(reused), TMSDLC-10(reused), TMSDLC-13(reused), TMSDLC-26(reused), TMSDLC-27(reused), TMSDLC-28(reused), TMSDLC-29(reused), TMSDLC-30(reused)
pr_url: none
confluence: none
verdict: n/a
artifacts: jira_search_jql="project = TMSDLC AND (\"Epic Link\" = TMSDLC-3 OR parent = TMSDLC-3)"; jira_issue_reads=[TMSDLC-4,TMSDLC-7,TMSDLC-8,TMSDLC-10,TMSDLC-13,TMSDLC-26,TMSDLC-27,TMSDLC-28,TMSDLC-29,TMSDLC-30]
changes_and_decisions: |
  pr_plan:
    branch: run/phase1-clean
    base: main
    draft_pr_title: "Phase 1: Standard error envelope, backend validation/normalization, safe reorder + safety tests"
    draft_pr_description: |
      Implements Phase 1 reliability scope under epic TMSDLC-3:
      - E1: Consistent API error envelope & frontend user feedback
      - E2: Backend validation and input normalization for todos
      - E5: Robust, atomic reorder with predictable failures
      - Safety: Regression coverage (server/client/e2e) to prevent drift
      Linked Jira: TMSDLC-3, TMSDLC-4, TMSDLC-7, TMSDLC-8, TMSDLC-10, TMSDLC-13, TMSDLC-26, TMSDLC-27, TMSDLC-28, TMSDLC-29, TMSDLC-30
test_evidence: NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: none
approval_required: Confirm decisions D1-D3 (error code taxonomy; reorder 400/409 semantics for missing ids; empty category normalization) before implementation stage.
next_stage_needs: Use Jira backlog under TMSDLC-3 (reused issues + acceptance criteria already in Jira) and pr_plan; implement on branch run/phase1-clean without repo changes in this stage.
=== END HANDOFF ===
```

**Full output:**

```
HANDOFF RECEIVED: BA analysis, status COMPLETE, open_issues none.

## 1) BA Input Digest (Phase 1 / scope + constraints)
**Scope (from BA handoff + user scope list):**
- Epic: **TMSDLC-3** “Phase 1 – API reliability & data integrity (E1/E2/E5 + safety tests)”
- **E1**: Standard API error envelope (TMSDLC-4)
- **E2**: Backend validation and input normalization (TMSDLC-7, TMSDLC-8)
- **E5**: Robust and safe reorder (TMSDLC-10)
- **Safety tests**: (TMSDLC-13)

**BA gaps referenced:**  
- **G1**: Dual error handling (global middleware + route wrapper) can drift  
- **G2**: Error code taxonomy ambiguity between layers  
- **G3**: Reorder semantics need formalization/traceability (400 vs 409, etc.)  
- **G4**: Safety tests exist but need explicit mapping to Phase 1 risks

**Constraints:**
- Do **not** modify repository in this stage.
- Must use Jira project **TMSDLC** and epic **TMSDLC-3**.
- Must **search Jira first**, then **reuse/update**; create only missing.
- Acceptance criteria must be **published into Jira issue descriptions** in **Given/When/Then**.

## 2) Candidate Enhancements (within approved Phase 1)
| ID | Description | Impacted areas | Assumptions |
|---|---|---|---|
| E1 | Standardize API error envelope + consistent codes/status | Server middleware + client error display | Client uses stable `{error:{code,message,details?}}` |
| E2 | Enforce backend validation and normalize inputs | Server request handling & persistence | Rules align to current fields (todo/title/category/priority/completed) |
| E5 | Safe, atomic reorder and predictable failures | Server reorder endpoint + client reorder UX | Failures never partially persist changes |
| Safety | Add regression tests for E1/E2/E5 | Server tests + client tests + Playwright E2E | CI runs these suites |

## 3) Prioritized List (rubric + rationale)
Scoring: Value (1–5), Complexity (1–5), Dependencies (1–5), Risk (1–5). Priority favors high value/risk reduction with manageable complexity.

| Item | Value | Complexity | Dependencies | Risk | Priority | Rationale |
|---|---:|---:|---:|---:|---|---|
| E1 error envelope | 5 | 3 | 2 | 5 | P0 | Cross-cutting; reduces support/debug time; prevents inconsistent UX (G1/G2) |
| E5 safe reorder | 5 | 3 | 2 | 4 | P0 | Data integrity; high user-visible impact; must be atomic and spec’d (G3) |
| E2 validation | 4 | 2 | 1 | 4 | P0 | Prevents bad data; stabilizes downstream behaviors |
| Safety tests | 5 | 3 | 3 | 5 | P0 | Required to deliver Phase 1 safely and lock in behaviors (G4); depends on E1/E2/E5 decisions |

## 4) Phased Implementation Plan (Phase 1 roadmap)
### Phase 1A — Align error contract + decision points (entry: stories ready; exit: contract unambiguous)
- Confirm client-visible error code taxonomy (standard set vs allowing domain-specific).
- Confirm reorder error semantics (unknown IDs=400, missing IDs=409, duplicates=400).
- Confirm normalization rules for empty strings (e.g., category).

**Gate:** acceptance criteria for E1/E2/E5 are testable and consistent.

### Phase 1B — Implement backend behavior + client feedback (entry: contract; exit: all endpoints comply)
- E1 backend standardization (single path or verified equivalence across both mechanisms).
- E2 validation & normalization implemented consistently for create/update and query params.
- E5 reorder remains atomic and returns standardized errors.

**Gate:** backend unit/integration tests updated/added; client displays usable error messages.

### Phase 1C — Safety/regression test hardening (entry: behaviors stabilized; exit: CI protects Phase 1)
- Expand server tests for envelope + reorder invariants.
- Expand client API tests and targeted Playwright E2E coverage for critical flows.

**Exit criteria:** all Phase 1 tests pass in CI (CI is UNVERIFIED in this stage—no tool run).

## 5) Proposed Backlog (Jira maintenance performed)
### Jira search results (children under TMSDLC-3)
Jira already contains Phase 1 scope issues and supporting tasks under **TMSDLC-3**:
- Stories: **TMSDLC-4, TMSDLC-7, TMSDLC-8, TMSDLC-10, TMSDLC-13**
- Tasks: **TMSDLC-26, TMSDLC-27, TMSDLC-28, TMSDLC-29, TMSDLC-30**

These already include Given/When/Then acceptance criteria in their descriptions.

### Actions taken in Jira (confirmed by Jira)
No updates/creates were required to satisfy the instruction “create only what is missing” for E1/E2/E5 + safety tests; therefore **all items are reused as-is**.

#### Confirmed Jira issue table (from Jira API)
| Key | Type | Summary | Action |
|---|---|---|---|
| TMSDLC-3 | Epic | Phase 1 – API reliability & data integrity (E1/E2/E5 + safety tests) | reused (found via parent refs) |
| TMSDLC-4 | Story | E1: Standardize API error response shape and status codes | reused |
| TMSDLC-7 | Story | E2: Enforce backend validation for task create/update and reject invalid input | reused |
| TMSDLC-8 | Story | E2: Normalize task inputs on write (trim strings, canonicalize enums, defaults) | reused |
| TMSDLC-10 | Story | E5: Implement robust and safe task reorder API (atomic, validated, predictable) | reused |
| TMSDLC-13 | Story | Phase 1 Safety: Add automated regression tests for error handling, validation, and reorder | reused |
| TMSDLC-26 | Task | E1: Implement Express error-handling middleware and consistent error envelope | reused |
| TMSDLC-27 | Task | E1: Frontend - map API error envelope to user-friendly messages (ErrorBanner) | reused |
| TMSDLC-28 | Task | E2: Define and document backend validation + normalization rules per field | reused |
| TMSDLC-29 | Task | E5: Make reorder operation atomic and reject partial updates on failure | reused |
| TMSDLC-30 | Task | Safety tests: Add Playwright E2E coverage for critical Phase 1 flows | reused |

**Acceptance criteria published:** YES (already present in the Jira issue descriptions for the Phase 1 scope issues listed above; verified via issue GETs for TMSDLC-4/7/8/10/13/26/27/28/29/30).

**jira_issues_created_or_updated:** none (reuse only; Jira confirmed reads)

**jira_issue_keys:** TMSDLC-3, TMSDLC-4, TMSDLC-7, TMSDLC-8, TMSDLC-10, TMSDLC-13, TMSDLC-26, TMSDLC-27, TMSDLC-28, TMSDLC-29, TMSDLC-30

**jira_issue_urls (confirmed):**
- https://shuklavandna56.atlassian.net/browse/TMSDLC-3
- https://shuklavandna56.atlassian.net/browse/TMSDLC-4
- https://shuklavandna56.atlassian.net/browse/TMSDLC-7
- https://shuklavandna56.atlassian.net/browse/TMSDLC-8
- https://shuklavandna56.atlassian.net/browse/TMSDLC-10
- https://shuklavandna56.atlassian.net/browse/TMSDLC-13
- https://shuklavandna56.atlassian.net/browse/TMSDLC-26
- https://shuklavandna56.atlassian.net/browse/TMSDLC-27
- https://shuklavandna56.atlassian.net/browse/TMSDLC-28
- https://shuklavandna56.atlassian.net/browse/TMSDLC-29
- https://shuklavandna56.atlassian.net/browse/TMSDLC-30

## 6) Dependency / Risk / Decision Register
**Dependencies**
- E1 backend envelope (TMSDLC-26) must land before Safety tests assert envelope (TMSDLC-13).
- E5 reorder invariants (TMSDLC-29) must land before reorder regression coverage (TMSDLC-13 / TMSDLC-30).
- Frontend mapping (TMSDLC-27) depends on finalized error code taxonomy (E1 decision).

**Risks**
- R1 (G1/G2): Two error-normalization paths drift → inconsistent UX. Mitigation: choose one canonical path or enforce strict equivalence with tests.
- R2 (G3): Reorder failure semantics unclear → client mismatch. Mitigation: lock statuses/details in AC and tests.
- R3: E2 normalization changes could be backward-incompatible. Mitigation: codify exact normalization and add tests around persisted values.

**Decisions needed (lightweight)**
- D1: Allowed client-facing `error.code` set (strict standardized vs allow domain-specific).
- D2: Finalize 400 vs 409 semantics for reorder “missing ids” (ticket currently suggests 409 may remain).
- D3: Field normalization rules for empty category / whitespace-only strings.

---

### Return requirements (explicit)
- **any failures and exact reason:** none (Jira search and issue reads succeeded)

=== HANDOFF ===
stage: Planning and Jira backlog
status: COMPLETE
repo: VandnaShukla147/todo-app
branch: run/phase1-clean
jira_keys: TMSDLC-3(reused), TMSDLC-4(reused), TMSDLC-7(reused), TMSDLC-8(reused), TMSDLC-10(reused), TMSDLC-13(reused), TMSDLC-26(reused), TMSDLC-27(reused), TMSDLC-28(reused), TMSDLC-29(reused), TMSDLC-30(reused)
pr_url: none
confluence: none
verdict: n/a
artifacts: jira_search_jql="project = TMSDLC AND (\"Epic Link\" = TMSDLC-3 OR parent = TMSDLC-3)"; jira_issue_reads=[TMSDLC-4,TMSDLC-7,TMSDLC-8,TMSDLC-10,TMSDLC-13,TMSDLC-26,TMSDLC-27,TMSDLC-28,TMSDLC-29,TMSDLC-30]
changes_and_decisions: |
  pr_plan:
    branch: run/phase1-clean
    base: main
    draft_pr_title: "Phase 1: Standard error envelope, backend validation/normalization, safe reorder + safety tests"
    draft_pr_description: |
      Implements Phase 1 reliability scope under epic TMSDLC-3:
      - E1: Consistent API error envelope & frontend user feedback
      - E2: Backend validation and input normalization for todos
      - E5: Robust, atomic reorder with predictable failures
      - Safety: Regression coverage (server/client/e2e) to prevent drift
      Linked Jira: TMSDLC-3, TMSDLC-4, TMSDLC-7, TMSDLC-8, TMSDLC-10, TMSDLC-13, TMSDLC-26, TMSDLC-27, TMSDLC-28, TMSDLC-29, TMSDLC-30
test_evidence: NOT_EXECUTED: npm ci | exit code n/a | n/a | commit SHA tested n/a | who ran it n/a
open_issues: none
approval_required: Confirm decisions D1-D3 (error code taxonomy; reorder 400/409 semantics for missing ids; empty category normalization) before implementation stage.
next_stage_needs: Use Jira backlog under TMSDLC-3 (reused issues + acceptance criteria already in Jira) and pr_plan; implement on branch run/phase1-clean without repo changes in this stage.
=== END HANDOFF ===
```
