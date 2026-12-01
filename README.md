# Todo List

A full-stack todo list web application with category management, priority levels, search/filter, and drag-and-drop reordering.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite |
| Styling | CSS Modules |
| Backend | Node.js + Express |
| Database | SQLite (better-sqlite3) |
| Monorepo | npm workspaces |

## Features

- Create, edit, delete, and toggle completion of todos
- Categorize todos with custom labels
- Set priority levels (High / Medium / Low) with color-coded badges
- Search todos by title
- Filter by category and/or priority
- Drag-and-drop reordering with persistent sort order
- SQLite database for data persistence
- RESTful API with full CRUD support

## Quick Start

### Prerequisites

- Node.js >= 18
- npm >= 9

### Install

```bash
cd todo-app
npm install
```

### Run (see runbook)

Local run instructions are maintained in the runbook:

- Runbook: [RUNBOOK-LOCAL-DEPLOY.md](./RUNBOOK-LOCAL-DEPLOY.md)

Start the backend and frontend in two separate terminals (recommended):

```bash
# Terminal 1 — Backend (port 3001)
npm run start:server

# Terminal 2 — Frontend (port 5173)
npm run dev:client
```

Open **http://localhost:5173** in your browser.

Smoke-check both services:

```bash
npm run smoke
```

### Test (local)

Canonical local setup and test commands live in:

- Runbook: [RUNBOOK-LOCAL-DEPLOY.md](./RUNBOOK-LOCAL-DEPLOY.md)

Exact commands used for local verification (do not assume other scripts):

```bash
# Install (repo root)
npm install

# Run all unit tests + E2E (repo root)
npm run test:all

# E2E (Chrome channel)
PW_CHANNEL=chrome npm run test:e2e
```

> Note: Any Gherkin `.feature` files in the repo are **documentation/specs only** and are not executed by any automated test runner.

### Build for Production

```bash
# Build (repo root)
npm run build

# Preview (client)
npm run preview
```

## Project Structure

```
todo-app/
├── client/                  # React frontend
│   ├── src/
│   │   ├── App.jsx          # Root component & state management
│   │   ├── api/todos.js     # API request layer
│   │   └── components/
│   │       ├── TodoForm.jsx  # Add/edit form
│   │       ├── TodoList.jsx  # List container + drag-and-drop
│   │       ├── TodoItem.jsx  # Single todo item
│   │       └── FilterBar.jsx # Search & filter controls
│   └── vite.config.js       # Vite config with API proxy
│
└── server/                  # Express backend
    ├── index.js             # Server entry point
    ├── db.js                # SQLite initialization
    └── routes/todos.js      # REST API routes
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/todos` | List todos (supports `?category=`, `?priority=`, `?search=`) |
| POST | `/api/todos` | Create a new todo |
| PUT | `/api/todos/:id` | Update a todo |
| DELETE | `/api/todos/:id` | Delete a todo |
| PUT | `/api/todos/reorder` | Batch update sort order |

Notes:
- Reorder errors: **unknown IDs => 400**, **missing IDs => 409**.
- If behavior diverges from this README, treat it as documentation drift and prefer the implementation + tests as the source of truth.

### Phase 1 behavior (E1/E2/E5)

Phase 1 focuses on baseline SDLC readiness and API/UX stability:

- **E1**: Documented local run/test workflow and traceability artifacts (see sections below and runbook).
- **E2**: Standardized API error response envelope (see below) for consistent client handling.
- **E5**: Verified local test execution evidence recorded for the Phase 1 QA branch/commit (human-supervised; not platform-executed).

#### Standard error envelope

When requests fail, the API responds with a consistent JSON envelope. Fields are intended to be stable for client parsing.

```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "OPTIONAL_MACHINE_CODE",
    "details": {}
  }
}
```

Notes:
- HTTP status codes still communicate the primary failure reason (e.g., 400/404/409/500).
- `code` and `details` are optional and may be omitted when not applicable.

See [DEVELOPMENT.md](./DEVELOPMENT.md) for detailed API documentation, database schema, frontend architecture, and development guides.

## Phase 1 SDLC artifacts (E1/E2/E5)

This README documents Phase 1 expectations and evidence without changing the published API surface.

### Tracking

- Jira: **E1**, **E2**, **E5**

### Pull Requests

- PR(s): https://github.com/VandnaShukla147/todo-app/pull/2 (Phase 1 into main), https://github.com/VandnaShukla147/todo-app/pull/3 (QA, runbook and docs into phase1-pipeline-run)

### Verification baseline

- Branch: `phase1-qa-tests`
- Commit: `5ca9a6f`
- Evidence type: **human-supervised local execution** (not platform-executed)

## Testing

Canonical local setup and commands live in:

- Runbook: [RUNBOOK-LOCAL-DEPLOY.md](./RUNBOOK-LOCAL-DEPLOY.md)

### Exact commands (local)

Do not invent other scripts—use these explicit commands and existing package scripts:

```bash
# Clean install (repo root)
npm ci

# Server unit tests (Node test runner)
cd server
node --test
npm test

# Client unit tests
cd ../client
npm test

# Playwright E2E
npx playwright test

# Client production build (from repo root)
cd ..
npm run build --workspace=client
```

> Note: Any Gherkin `.feature` files in the repo are **documentation only** and are not executed as part of the automated test run.

### Verified local test evidence (Phase 1)

**EXECUTED locally (human-supervised)** on:
- Branch: `phase1-qa-tests`
- Commit: `5ca9a6f`
- PR status: **#3** into `phase1-pipeline-run` is **open / not merged**

Results:
- Playwright: **10/10** passed
- Server tests: **13/13** passed
- Client tests: **5/5** passed
- Client build: **succeeded**

## License

MIT
