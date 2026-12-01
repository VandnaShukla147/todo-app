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

- [RUNBOOK-LOCAL-DEPLOY.md](./RUNBOOK-LOCAL-DEPLOY.md)

Start the backend and frontend in two separate terminals:

```bash
# Terminal 1 — Backend (port 3001)
cd server
npm start

# Terminal 2 — Frontend (port 5173)
cd client
npm run dev
```

Open **http://localhost:5173** in your browser.

### Test (local)

Use the existing runbook for canonical commands and environment details:

- [RUNBOOK-LOCAL-DEPLOY.md](./RUNBOOK-LOCAL-DEPLOY.md)

Common local commands (may vary by workspace/package scripts; see runbook):

```bash
# From repo root (or per runbook)
npm test

# Client unit tests (if configured)
cd client
npm test

# Playwright E2E (if configured)
cd client
npx playwright test
```

### Build for Production

```bash
cd client
npm run build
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

> Add/verify links as part of your repo workflow. This README documents Phase 1 expectations and evidence without changing the published API surface.

### Tracking

- Jira: **E1**, **E2**, **E5**

### Pull Requests

- PR(s): _Add links here_

### Verification baseline

- Branch: `phase1-qa-tests`
- Commit: `5ca9a6f`
- Evidence type: **human-supervised local execution** (not platform-executed)

## Testing

Canonical local setup and commands live in:

- [RUNBOOK-LOCAL-DEPLOY.md](./RUNBOOK-LOCAL-DEPLOY.md)

### Unit tests

Run unit tests using the commands/scripts defined in the runbook and package scripts.

### Playwright (E2E)

Run Playwright tests using the commands/scripts defined in the runbook and package scripts.

### Verified local test evidence (Phase 1)

The following evidence is recorded for `phase1-qa-tests@5ca9a6f` as **human-supervised**:

- Unit test run: _paste summary/output snippet or attach artifact link_
- Playwright run: _paste summary/output snippet or attach artifact link_

## License

MIT
