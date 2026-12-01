# Local build & run runbook (Phase 1)

Scope: Phase 1 (E1 error envelope, E2 validation, E5 reorder) plus safety tests.

This repo is an npm workspaces monorepo:
- `server/` (Express + SQLite via better-sqlite3)
- `client/` (React + Vite)

> DEPLOYED: NO
>
> This runbook documents **local** build/run/smoke-test commands only. It does not perform any cloud deployment.

## Prerequisites

- Node.js >= 20 (Playwright `@playwright/test` requires Node >= 20)
- npm >= 9
- (optional for `PW_CHANNEL=chrome`) Google Chrome installed

## Install

From repo root:

```bash
npm ci
```

## Run (development)

Open two terminals.

**Terminal 1 — backend** (port 3001):

```bash
npm run start:server
```

**Terminal 2 — frontend** (port 5173):

```bash
npm run start:client
```

Open:
- App: http://localhost:5173
- API: http://localhost:3001/api/todos

## Build (production bundle)

Build the client bundle:

```bash
npm run build:client
```

Preview the built client (still expects the API on port 3001 via Vite preview proxy if configured):

```bash
npm run preview:client
```

## Run ("prod-like" local)

The server is always started the same way (there is no separate production server binary).

```bash
# Terminal 1
npm run start:prod:server

# Terminal 2 (optional; serves client dist with Vite preview)
npm run preview:client
```

## Smoke test

Start server + client first, then run:

```bash
npm run smoke
```

What it checks:
- `GET http://localhost:3001/api/todos` responds 2xx
- `GET http://localhost:5173/` responds 2xx/3xx

## Tests

### Unit/integration tests (Node built-in test runner)

```bash
npm run test:unit
```

Or individually:

```bash
npm run test:server
npm run test:client
```

### Playwright E2E tests

Install browsers (first time only):

```bash
npx playwright install --with-deps
```

Run:

```bash
# Default Playwright channel
npm run test:e2e

# If you have Chrome installed and want Playwright to run against it
PW_CHANNEL=chrome npm run test:e2e
```

Notes:
- The Playwright config starts both servers using npm workspaces.
- Reports are generated in `playwright-report/` and `test-results/`.
