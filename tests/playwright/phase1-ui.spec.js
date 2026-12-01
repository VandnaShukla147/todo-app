import { test, expect } from '@playwright/test';

// NOTE: These tests assume the app is running and uses the persisted sqlite DB.
// For deterministic runs, execute against a clean DB or add a test-only reset endpoint.

test.describe('Phase 1 UI safety checks (E1/E2/E5)', () => {
  test('shows an error banner when the API returns a BAD_REQUEST envelope', async ({ page }) => {
    // Force the frontend to call an endpoint that will return 400
    // by injecting an invalid query param into the initial load.
    // We do this by intercepting the GET /api/todos request.
    await page.route('**/api/todos**', async (route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('foo', 'bar');
      await route.continue({ url: url.toString() });
    });

    await page.goto('/');

    // The banner should show (exact text may vary; assert stable substring)
    const banner = page.getByRole('alert');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(/invalid request|bad request|unknown/i);
  });

  test('prevents creating a todo with a blank title (client-side required)', async ({ page }) => {
    await page.goto('/');

    // Add button should not create when title empty
    await page.getByRole('button', { name: /add/i }).click();

    // Expect an alert banner due to validation (client or server)
    const banner = page.getByRole('alert');
    await expect(banner).toBeVisible();
  });

  test('disables drag-and-drop reorder when search filter is active', async ({ page }) => {
    await page.goto('/');

    // Enter a search term (FilterBar input is type text; use placeholder fallback)
    const search = page.locator('input[type="text"]').first();
    await search.fill('a');

    // Expect that the UI indicates reorder is disabled.
    // Implementation uses draggable prop on todo items and canReorder guard.
    // We assert at least one item is not draggable.
    const firstItem = page.locator('[draggable]').first();
    // If no [draggable] element is found, the app may set draggable=false.
    // So check for a TodoItem element that has draggable attribute explicitly false.
    const anyDraggableFalse = page.locator('[draggable="false"]').first();
    await expect(anyDraggableFalse).toBeVisible();
  });
});
