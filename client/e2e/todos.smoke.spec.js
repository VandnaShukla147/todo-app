import { test, expect } from '@playwright/test';

// NOTE: These tests assume the dev servers are started by the Playwright webServer config.
// They use stable selectors where possible (role/placeholder/text).

test('can create a todo and see it in the list', async ({ page }) => {
  await page.goto('/');

  const input = page.getByPlaceholder('Enter a new task...');
  await input.fill('playwright smoke todo');

  await page.getByRole('button', { name: 'Add Task' }).click();

  await expect(page.getByText('playwright smoke todo')).toBeVisible();
});

test('shows API error banner when invalid todo is submitted', async ({ page }) => {
  await page.goto('/');

  // Submitting an empty title should yield a 400 from the API and an error banner in the UI.
  await page.getByRole('button', { name: 'Add Task' }).click();

  // App-level banner uses role="alert"
  await expect(page.getByRole('alert')).toContainText(/invalid request/i);
});
