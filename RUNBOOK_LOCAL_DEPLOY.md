# Local Build & Runbook (Phase 1)

This repository is an **npm workspaces** monorepo with:
- `server/` (Express + SQLite)
- `client/` (React + Vite)

This runbook documents **local build and run** steps only.

> DEPLOYED: **NO** (this document provides commands; nothing is deployed by the platform).

---

## Prerequisites

- Node.js >= 18 (Node 20+ recommended)
- npm >= 9

---

## Install

From repo root:

```bash
npm install
```

---

## Run locally (development)

Open **two terminals**.

### Terminal 1 — backend

```bash
npm run start:server
```

Backend listens on: `http://localhost:3001`

### Terminal 2 — frontend dev server

```bash
npm run dev:client
```

Frontend listens on: `http://localhost:5173`

---

## Build locally (production bundle)

```bash
npm run build
```

This produces the client bundle in `client/dist/`.

To preview the production bundle:

```bash
npm run preview:client
```

---

## Tests (local)

### Unit/API tests (repo-standard)

```bash
npm run test:all
```

### E2E tests (Playwright)

If Playwright is installed/configured (see `playwright.config.js`):

```bash
npm run test:e2e
```

> Note: Gherkin `.feature` files under `tests/bdd/` are **documentation only**. There is no step-definition runner wired up.

---

## Smoke test

With backend + frontend already running, run:

```bash
npm run smoke
```

Defaults:
- `SMOKE_SERVER_URL=http://localhost:3001`
- `SMOKE_CLIENT_URL=http://localhost:5173`

Override example:

```bash
SMOKE_CLIENT_URL=http://localhost:4173 npm run smoke
```

---

## Minimal manual smoke checklist

1) Open `http://localhost:5173`
2) Create a todo
3) Edit it
4) Toggle completion
5) Delete it
6) Verify that enabling search/filters disables drag-and-drop reordering

---

## Troubleshooting

- If ports are in use, stop existing processes or change ports.
- Backend DB file is `server/todos.db` (SQLite). For a clean run, stop the server and remove the DB file.

```bash
rm -f server/todos.db
```
