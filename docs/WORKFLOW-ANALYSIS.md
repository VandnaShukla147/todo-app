# TaskManager_Agentic_SDLC: Complete Workflow Analysis

> **Update:** the launcher approach proposed at the end of this document was dropped. The CodeMie web GUI stays the only place workflows run; `scripts/evidence-collector/` reads finished executions read-only (`npm run evidence`).

**Source:** Fetched via `codemie sdk workflows get 3d5edad1-b8f5-4ce4-885e-23280255c8ba --json` on 2026-12-16

**Workflow ID:** `3d5edad1-b8f5-4ce4-885e-23280255c8ba`  
**Mode:** Sequential  
**Last Updated:** 2026-12-16T10:29:10.350988

---

## Executive Summary

This is a **14-state sequential workflow** with **7 unique assistants**:
- **9 primary stages** (BA through Final Summary)
- **3 rework passes** (rework_1, rework_2, unused rework_3 fallback)
- **3 review checkpoints** (review_output, review_2, review_3)
- **3 conditional switches** that route based on `verdict == 'APPROVED'`

**Human gates:** 11 `interrupt_before: true` gates pause the workflow before:
1. Planning (stage 2)
2. Architecture (stage 3)
3. Implementation (stage 4, first time and each rework)
4. Review (stage 5, first time and re-reviews)
5. QA (stage 6)
6. Build/Deploy (stage 7)
7. Documentation (stage 8)
8. Final Summary (stage 9)

The only stage with `interrupt_before: false` is **BA Analysis** (stage 1).

---

## 1. Assistants Mapped to Stages

| Assistant Alias | Real ID (shortened) | Registered Name | Used in States |
|---|---|---|---|
| `business_analyst` | `b5ab243d-...` | TaskManager_BA_Assistant | `ba_analysis`, `final_summary` |
| `assistant_1` | `e8b22191-...` | SDLC Planning Agent | `planning_output` |
| `assistant_2` | `af4a1aa2-...` | SDLC Solution Architect | `architecture_output` |
| `assistant_3` | `d8e43a63-...` | SDLC Implementation Agent | `implementation_output`, `rework_1`, `rework_2`, `build_deploy_output` |
| `assistant_4` | `b1917c46-...` | SDLC Code Review Agent | `review_output`, `review_2`, `review_3` |
| `assistant_5` | `347461fd-...` | SDLC QA Test Agent | `test_output` |
| `assistant_6` | `9804407c-...` | SDLC Documentation Agent | `documentation_output` |

---

## 2. Complete State Flow

```
start
  ↓
ba_analysis (business_analyst, no gate)
  ↓
planning_output (assistant_1, GATE)
  ↓
architecture_output (assistant_2, GATE)
  ↓
implementation_output (assistant_3, GATE)
  ↓
review_output (assistant_4, GATE)
  ↓
switch_1: verdict == 'APPROVED' ?
  YES → test_output
  NO  → rework_1 (assistant_3, GATE)
           ↓
         review_2 (assistant_4, GATE)
           ↓
         switch_2: verdict == 'APPROVED' ?
           YES → test_output
           NO  → rework_2 (assistant_3, GATE)
                    ↓
                  review_3 (assistant_4, GATE)
                    ↓
                  switch_3: verdict == 'APPROVED' ?
                    YES → test_output
                    NO  → final_summary (human decision needed)
  ↓
test_output (assistant_5, GATE)
  ↓
build_deploy_output (assistant_3, GATE)
  ↓
documentation_output (assistant_6, GATE)
  ↓
final_summary (business_analyst, GATE)
  ↓
end
```

---

## 3. Human Approval Gates

Every state except `ba_analysis` has `interrupt_before: true`. The workflow pauses before each of these states and waits for a **resume** call.

| State | Gate # | Purpose |
|---|---|---|
| `planning_output` | 1 | Approve BA findings and proceed to planning |
| `architecture_output` | 2 | Approve planning and Jira backlog |
| `implementation_output` | 3 | Approve architecture design |
| `review_output` | 4 | Approve implementation start (first time) |
| `rework_1` | 5 | Approve rework after CHANGES_REQUIRED |
| `review_2` | 6 | Approve re-review 2 |
| `rework_2` | 7 | Approve second rework |
| `review_3` | 8 | Approve re-review 3 |
| `test_output` | 9 | Approve QA start |
| `build_deploy_output` | 10 | Approve build/deploy |
| `documentation_output` | 11 | Approve documentation |
| `final_summary` | 12 | Approve final summary |

**SDK behavior (verified):** When `interrupt_before: true`, the execution status becomes `Interrupted`. A `resume()` call moves it forward.

---

## 4. Stage Inputs and Outputs

### BA Analysis
- **Input:** Workflow start prompt (must contain `DEMO_BRANCH=<branch>`)
- **Output:** `ba_handoff` (string containing the HANDOFF block with gaps G1, G2, etc.)
- **Passes to next:** `ba_handoff` → Planning

### Planning
- **Input:** `ba_handoff`
- **Output:** `planning_handoff` (Jira keys, PR plan, acceptance criteria)
- **Passes to next:** Both handoffs → Architecture

### Architecture
- **Input:** `ba_handoff`, `planning_handoff`
- **Output:** `architecture_handoff` (design, Confluence page ID/URL)
- **Passes to next:** All three handoffs → Implementation

### Implementation
- **Input:** `planning_handoff`, `architecture_handoff`
- **Output:** `implementation_handoff` (branch, files, commits, PR URL)
- **Passes to next:** All handoffs → Review

### Review
- **Input:** `implementation_handoff`, `planning_handoff`, `architecture_handoff`
- **Output:** JSON with `verdict`, `summary`, `findings`, `handoff`
- **Conditional:** If `verdict == 'APPROVED'` → QA, else → Rework 1

### Rework 1
- **Input:** Implicit (reads latest review from conversation)
- **Output:** No schema (implicit handoff)
- **Passes to:** Review 2

### Review 2
- **Input:** Implicit (rework handoff from conversation)
- **Output:** JSON with `verdict`, `summary`, `findings`, `handoff`
- **Conditional:** If `verdict == 'APPROVED'` → QA, else → Rework 2

### Rework 2
- **Input:** Implicit
- **Output:** No schema
- **Passes to:** Review 3

### Review 3
- **Input:** Implicit
- **Output:** JSON with `verdict`, `summary`, `findings`, `handoff`
- **Conditional:** If `verdict == 'APPROVED'` → QA, else → Final Summary (escalation)

### QA (test_output)
- **Input:** `planning_handoff`, `implementation_handoff`, `verdict`, `review_summary`, `review_findings`, `review_handoff`
- **Output:** `qa_handoff` (test assets, branch, PR, test status)
- **Passes to:** Build/Deploy

### Build/Deploy
- **Input:** `qa_handoff`
- **Output:** `build_deploy_handoff` (scripts, runbook, local commands)
- **Passes to:** Documentation

### Documentation
- **Input:** All prior handoffs (`ba_handoff` through `build_deploy_handoff`)
- **Output:** `documentation_handoff` (README, Confluence page)
- **Passes to:** Final Summary

### Final Summary
- **Input:** All handoffs (may be missing if stages didn't run)
- **Output:** `final_handoff` (read-only summary, overall status)
- **Passes to:** `end`

---

## 5. Stage Outputs Are Accessible via SDK ✅

**Yes, fully accessible:**

Each state produces an `output` that the SDK can fetch:

```javascript
const states = await executions(id).states(execId).list({per_page: 20});
for (const state of states.data) {
  const output = await executions(id).states(execId).getOutput(state.id);
  // output is the assistant's reply, including the HANDOFF block
}
```

The output is the **complete assistant reply**, including:
- The prose/markdown body
- The `=== HANDOFF ===` block at the end (for most stages)
- Review stages return JSON (the whole reply is `{verdict, summary, findings, handoff}`)

**What you need to save each stage as Markdown immediately:**

1. **Poll the execution:** `GET /v1/workflows/{id}/executions/{execId}` until `overall_status` changes from `In Progress` to `Interrupted`.
2. **List states:** `GET …/states?per_page=20` to find the state that just finished.
3. **Fetch its output:** `GET …/states/{stateId}/output`.
4. **Write the markdown:** Parse the HANDOFF block, write `NN-stage-name.md`.
5. **Resume:** Call `PUT …/resume` once you approve.

The state ID, name and status are in the list response. The output is a string (or JSON for reviews).

---

## 6. What Each Stage Receives

Every state's `input_schema` declares what it receives. The workflow **automatically passes the declared fields** from previous stages.

**Key insight:** The workflow runner on the platform:
- Stores each stage's output (the `output_schema` fields).
- Injects them into the next stage's prompt based on its `input_schema`.
- You don't manually pass them; the platform does.

---

## 7. The Review Loop in Detail

The loop has **three attempts**:

| Pass | Review | Rework | Max Reworks Reached? |
|---|---|---|---|
| 1 | `review_output` | `rework_1` | No |
| 2 | `review_2` | `rework_2` | No |
| 3 | `review_3` | (escalates to `final_summary`) | Yes |

If `review_3` still returns `CHANGES_REQUIRED`, the workflow goes to `final_summary` for a human decision. The final summary stage's task says: "If the last review returned CHANGES_REQUIRED, say a human decision is required."

---

## 8. Workflow Limitations Found in the YAML

1. **Rework states have no `output_schema`.** Their output is implicit (the assistant reply is stored, but the schema is empty). The next review reads it from the conversation.
2. **No result finalizer node.** The 12th export in `evidence/` is a result finalizer, but the YAML has no such state. It may have been added by the platform after the last state finished.
3. **No test execution.** QA and Build stages explicitly state "do not run commands; report NOT_EXECUTED." The workflow cannot execute tests or build steps.
4. **No deployment.** Build/Deploy must report `DEPLOYED: NO`.

---

## 9. What a Launcher Needs to Do

A VS Code launcher can safely drive this workflow by:

1. **Starting it:**
   ```javascript
   const run = await client.workflows.run(
     '3d5edad1-b8f5-4ce4-885e-23280255c8ba',
     'DEMO_BRANCH=run/phase1-clean\n\nPhase 1 scope: E1, E2, E5 plus safety tests.\nEpic: TMSDLC-3'
   );
   ```

2. **Polling for gates:**
   ```javascript
   let status = 'In Progress';
   while (status === 'In Progress' || status === 'Interrupted') {
     const exec = await executions(id).get(run.execution_id);
     status = exec.overall_status;
     
     if (status === 'Interrupted') {
       // Show approval modal
       const approved = await showGate();
       if (approved) {
         await executions(id).resume(run.execution_id);
       } else {
         await executions(id).abort(run.execution_id);
         break;
       }
     }
     await sleep(5000);
   }
   ```

3. **Fetching stage outputs immediately after each stage:**
   ```javascript
   const states = await executions(id).states(run.execution_id).list({per_page: 20});
   for (const state of states.data) {
     if (state.status === 'Succeeded') {
       const output = await executions(id).states(run.execution_id).getOutput(state.id);
       await fs.writeFile(`${state.id}.md`, output);
     }
   }
   ```

4. **Generating reports:** Once finished, fetch all outputs, parse HANDOFFs, and render `DOCUMENTATION.md` and `report.html`.

---

## 10. Can the Existing Workflow Save Its Own Outputs?

**No, not without modifying the YAML.**

The workflow definition has no "save to file" action. The assistants use tools like `create_file` and `update_file` to write **code** to the **repository**, not to save their own stage reports.

**To make each stage save its output automatically, you would:**

1. **Add a tool or action** that writes the stage output to a file (not in the repo, but in a separate artifacts store or S3 bucket).
2. **OR** modify each state's `task` to include: "At the end, write your complete reply to `{state_id}.md` using the file tool."

**But:** The assistants' file tools target the **repository**. Writing stage reports there would pollute the repo. A better approach is what the launcher does: fetch outputs via the SDK and write them locally.

---

## Summary: Can a Launcher Drive This Workflow?

**YES.**

| Requirement | Verified? |
|---|---|
| SDK can start the workflow | ✅ `workflows.run(id, userInput)` |
| SDK can poll for `Interrupted` status | ✅ `executions(id).get(execId)` returns `overall_status` |
| SDK can resume after each gate | ✅ `executions(id).resume(execId)` |
| SDK can fetch each stage's output | ✅ `.states(execId).getOutput(stateId)` |
| Stage outputs contain the HANDOFF block | ✅ Verified in the 12 exports |
| Launcher can write markdown and reports | ✅ No blocker |

**What is NOT verified:**
- How to authenticate (needs a token or Keycloak credentials).
- Whether `resume()` can carry a decision payload (it sends an empty body).

**Next step:** Write the launcher that uses the SDK to start, monitor, approve and fetch outputs. It will not modify the workflow itself.
