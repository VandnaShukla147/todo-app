# Local build & runbook (Phase 1)

DEPLOYED: NO

This repo is an **npm workspaces** monorepo with:
- `server/` (Express + SQLite)
- `client/` (React + Vite)

## Prerequisites
- Node.js >= 18 (Node 20+ recommended)
- npm >= 9

## Install
From repo root:

```bash
npm ci
```

## Run (development)
Start backend and frontend in separate terminals.

### Terminal 1: backend
```bash
npm run start:server
```

Backend will listen on **http://localhost:3001**.

### Terminal 2: frontend (Vite dev server)
```bash
npm run start:client
```

Frontend will listen on **http://localhost:5173**.

## Smoke test (local)
With the backend running:

```bash
npm run smoke
```

This checks that the API (`http://localhost:3001/api/todos`) and the client (`http://localhost:5173`) respond, and fails otherwise. Start both servers first.

## Build and preview (local)
Build the frontend:

```bash
npm run build
```

Preview the built frontend (separate terminal):

```bash
npm run preview:client
```

> Note: Vite preview defaults to port 4173.

## Unit tests
Run both server + client unit tests:

```bash
npm test
```

Or individually:

```bash
npm run test:server
npm run test:client
```

## End-to-end tests (Playwright)
From the repo root (the config starts both servers itself):

```bash
npx playwright install chromium   # first time only
npm run test:e2e                  # or: PW_CHANNEL=chrome npm run test:e2e
```

The `.feature` files in `tests/bdd/` are documentation only; no runner executes them.

## Common troubleshooting
- If port 3001 is in use, stop the process using it and rerun `npm run start:server`.
- If the UI cannot reach the API in dev mode, confirm `client/vite.config.js` is proxying `/api` to `http://localhost:3001`.
