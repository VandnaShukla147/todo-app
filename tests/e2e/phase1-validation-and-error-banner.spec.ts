import { test, expect } from '@playwright/test';

/**
 * Phase 1 UI safety tests (E1/E2):
 * - Form validation prevents creating a task with empty title
 * - API validation errors are surfaced via ErrorBanner
 */

test.describe('Phase 1: validation + error banner', () => {
  test('Client-side validation blocks empty title', async ({ page }) => {
    await page.goto('/');

    // Attempt submit without a title
    const addButton = page.getByRole('button', { name: /add/i });
    await addButton.click();

    // Expect inline validation message (client-side)
    await expect(page.getByText(/title is required/i)).toBeVisible();
  });

  test('Server-side validation error is shown in the error banner', async ({ page }) => {
    await page.goto('/');

    // Intercept create call and force a validation-style envelope
    await page.route('**/api/todos', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();

      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'BAD_REQUEST',
            message: 'Validation failed',
            details: { fields: { title: 'Title is required' } },
          },
        }),
      });
    });

    // Fill title to pass client validation, still get server 400
    await page.getByLabel(/title/i).fill('Valid title');
    await page.getByRole('button', { name: /add/i }).click();

    // Expect banner to render server error
    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/validation failed/i);

    // Dismiss banner
    await page.getByRole('button', { name: /dismiss/i }).click();
    await expect(alert).toBeHidden();
  });
});
