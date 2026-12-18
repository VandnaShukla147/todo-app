// TMSDLC-30: Phase 1 critical-flow E2E coverage
const { test, expect } = require('@playwright/test');

test('create todo via UI, then error banner appears on server error', async ({ page }) => {
  const title = `e2e-${Date.now()}`;
  await page.goto('/');
  await page.getByPlaceholder(/what needs to be done|title|add/i).first().fill(title);
  await page.getByRole('button', { name: /add/i }).click();
  await expect(page.getByText(title)).toBeVisible();

  await page.route('**/api/todos', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'BAD_REQUEST', message: 'Validation failed', details: { fields: { title: 'Title is required' } } } }),
        })
      : route.continue()
  );
  await page.getByPlaceholder(/what needs to be done|title|add/i).first().fill('will fail');
  await page.getByRole('button', { name: /add/i }).click();
  await expect(page.getByTestId('error-banner')).toContainText('Title is required');
});
