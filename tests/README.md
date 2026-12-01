# QA assets (Stage 6)

This folder contains **test assets** produced in the SDLC workflow:

- `tests/bdd/*.feature`: BDD/Gherkin specifications for Phase 1 scope (E1/E2/E5 + safety).
- `tests/playwright/*`: Playwright UI E2E tests (optional execution; see commands below).

## How to run (local)

### API/unit regression (existing repo tests)

From repo root:

```bash
npm install

# backend
cd server
npm test

# frontend API client
cd ../client
npm test

# frontend build regression
npm run build
```

### Playwright UI E2E

> Playwright is added under `tests/playwright`.

From repo root:

```bash
npm install

# install browsers once
npx playwright install --with-deps

# run E2E
npx playwright test
```

Playwright tests expect:
- backend running at `http://localhost:3001`
- frontend running at `http://localhost:5173`

Start them in two terminals:

```bash
# terminal 1
cd server
npm start

# terminal 2
cd client
npm run dev
```
