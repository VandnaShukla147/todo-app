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

## Quick Start (local)

Prerequisites:
- Node.js >= 18
- npm >= 9

Canonical local setup and commands are maintained in the runbook:
- Runbook: [RUNBOOK-LOCAL.md](./docs/RUNBOOK-LOCAL.md)

### Install (repo root)

```bash
npm ci
```

### Run (recommended: two terminals)

```bash
# Terminal 1 — Backend (port 3001)
npm run start:server

# Terminal 2 — Frontend (port 5173)
npm run start:client
```

Open **http://localhost:5173** in your browser.

### Smoke-check

```bash
npm run smoke
```

## Build for Production

```bash
# Build (repo root)
npm run build

# Preview the client build
npm run preview:client
```

## Testing (local)

Commands are available as repo-root workspace scripts:

```bash
# Server tests
npm run test:server

# Client tests
npm run test:client

# E2E tests (Playwright)
npm run test:e2e
```

Notes:
- Tests are **NOT_EXECUTED** as part of this README workflow; the commands are provided for local execution.
- Any Gherkin `.feature` files in the repo are **documentation/specs only** and are not executed by any automated test runner.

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

## Phase 1 (runbook + API stability)

Phase 1 focuses on baseline SDLC readiness and API/UX stability. For verified local setup and commands, use:
- Runbook: [RUNBOOK-LOCAL.md](./docs/RUNBOOK-LOCAL.md)

### Standard API error envelope

When requests fail, the API responds with a consistent JSON envelope intended to be stable for client parsing:

```json
{
  "error": {
    "code": "OPTIONAL_MACHINE_CODE",
    "message": "Human-readable error message",
    "details": {}
  }
}
```

Notes:
- HTTP status codes communicate the primary failure reason (e.g., 400/404/409/500).
- `code` is optional and may be omitted when not applicable.
- `details` is optional; when present it may be an object with additional context.

### Gherkin `.feature` files

Any Gherkin `.feature` files in the repository are **documentation/specs only** and are not executed by any automated test runner.

See [DEVELOPMENT.md](./docs/DEVELOPMENT.md) for detailed API documentation, database schema, frontend architecture, and development guides.

## License

MIT
## CodeMie workflow evidence

The `TaskManager_Agentic_SDLC` workflow runs in the CodeMie web GUI. After a run, collect it here (read-only, nothing is started or changed on the platform):

```bash
npm run evidence            # latest execution
npm run evidence -- <id>    # a specific execution id (or its first 8 characters)
npm run evidence:list       # list executions
```

Output goes to `evidence/codemie-workflow/<execution-id>/` (eight stage reports, `execution-summary.md`, `pipeline-report.html`). See [docs/](./docs/) for the other project documents.
