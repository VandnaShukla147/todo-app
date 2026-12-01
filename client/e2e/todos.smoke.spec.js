import { test, expect } from '@playwright/test';

// NOTE: These tests assume the dev servers are started by the Playwright webServer config.
// They use stable selectors where possible (role/placeholder/text).

test('can create a todo and see it in the list', async ({ page }) => {
  await page.goto('/');

  const input = page.getByPlaceholder('What needs to be done?');
  await input.fill('playwright smoke todo');

  await page.getByRole('button', { name: 'Add' }).click();

  await expect(page.getByText('playwright smoke todo')).toBeVisible();
});

test('shows inline validation error when invalid todo is submitted', async ({ page }) => {
  await page.goto('/');

  // Submitting an empty title should be blocked by client-side validation and show an inline error.
  await page.getByRole('button', { name: 'Add' }).click();

  await expect(page.getByRole('alert')).toHaveText('Title is required.');
});