const { test, expect } = require('@playwright/test');

const API = 'http://localhost:3001/api/todos';

async function deleteByTitle(request, title) {
  const res = await request.get(API, { params: { search: title } });
  if (!res.ok()) return;
  for (const todo of await res.json()) {
    if (todo.title === title) await request.delete(`${API}/${todo.id}`);
  }
}

test.describe('Smoke: create todo through the UI', () => {
  test('can create a todo and see it in the list', async ({ page, request }) => {
    const title = `Playwright smoke todo ${Date.now()}`;

    try {
      await page.goto('/');
      await page.getByPlaceholder('What needs to be done?').fill(title);
      await page.getByRole('button', { name: 'Add' }).click();

      await expect(page.getByText(title, { exact: true })).toBeVisible();
    } finally {
      await deleteByTitle(request, title);
    }
  });
});
