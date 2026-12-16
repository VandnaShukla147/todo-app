const { test, expect } = require('@playwright/test');

const API = 'http://localhost:3001/api/todos';

async function deleteByTitle(request, title) {
  const res = await request.get(API, { params: { search: title } });
  if (!res.ok()) return;
  for (const todo of await res.json()) {
    if (todo.title === title) await request.delete(`${API}/${todo.id}`);
  }
}

test.describe('Phase 1 (E1/E2): validation and error banner', () => {
  test('blank title is blocked in the form with an inline message', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add' }).click();

    await expect(page.getByRole('alert').filter({ hasText: 'Title is required.' })).toBeVisible();
    await expect(page.getByPlaceholder('What needs to be done?')).toHaveAttribute('aria-invalid', 'true');
  });

  test('inline validation message clears once the user types', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('Title is required.')).toBeVisible();

    await page.getByPlaceholder('What needs to be done?').fill('x');
    await expect(page.getByText('Title is required.')).toBeHidden();
  });

  test('a server error envelope is shown in the banner and can be dismissed', async ({ page }) => {
    await page.route('**/api/todos', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: { code: 'BAD_REQUEST', message: 'Invalid request', details: { fields: { title: 'must not be blank' } } },
        }),
      });
    });

    await page.goto('/');
    await page.getByPlaceholder('What needs to be done?').fill('Banner check');
    await page.getByRole('button', { name: 'Add' }).click();

    const banner = page.getByRole('alert').filter({ hasText: 'Invalid request' });
    await expect(banner).toBeVisible();

    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(banner).toBeHidden();
  });

  test('API rejects a blank title with the standard error envelope', async ({ request }) => {
    const res = await request.post(API, { data: { title: '   ' } });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe('BAD_REQUEST');
    expect(typeof body.error.message).toBe('string');
  });

  test('API rejects an unknown query parameter with 400', async ({ request }) => {
    const res = await request.get(API, { params: { bogus: '1' } });
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe('BAD_REQUEST');
  });

  test('API trims the title on create', async ({ request }) => {
    const unique = `Trim check ${Date.now()}`;
    try {
      const res = await request.post(API, { data: { title: `  ${unique}  ` } });
      expect(res.status()).toBe(201);
      expect((await res.json()).title).toBe(unique);
    } finally {
      await deleteByTitle(request, unique);
    }
  });
});
