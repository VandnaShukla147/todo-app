# BDD / Gherkin assets

The `.feature` files in this folder are **specifications** (living documentation) produced as part of Stage 6.

This repository does not currently include a Gherkin runner (e.g., Cucumber/Behave).

## How to execute (options)

1. **Keep as documentation only** (current default)
   - Use the existing Node tests in `server/routes/__tests__` and `client/src/api/__tests__` for automated coverage.

2. **Add a runner later** (requires product/tech approval)
   - Example: `@cucumber/cucumber` with step definitions that call the running API.
   - This is intentionally NOT included in Phase 1 unless approved.
