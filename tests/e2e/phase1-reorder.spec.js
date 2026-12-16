const { test, expect } = require('@playwright/test');

const API = 'http://localhost:3001/api/todos';

test.describe('Phase 1 (E5): reorder safety', () => {
  test('reorder with an unknown id returns 400 and does not change order', async ({ request }) => {
    const before = await (await request.get(API)).json();

    const res = await request.put(`${API}/reorder`, { data: { orderedIds: [999999999] } });
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe('BAD_REQUEST');

    const after = await (await request.get(API)).json();
    expect(after.map((t) => t.id)).toEqual(before.map((t) => t.id));
  });

  test('reorder with duplicate ids returns 400', async ({ request }) => {
    const res = await request.put(`${API}/reorder`, { data: { orderedIds: [1, 1] } });
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe('BAD_REQUEST');
  });

  test('reorder with a non-array payload returns 400', async ({ request }) => {
    const res = await request.put(`${API}/reorder`, { data: { orderedIds: 'nope' } });
    expect(res.status()).toBe(400);
  });

  test('UI shows the reorder hint and disables dragging while a filter is active', async ({ page, request }) => {
    const stamp = Date.now();
    const titles = [`Reorder A ${stamp}`, `Reorder B ${stamp}`];
    const created = [];

    try {
      for (const title of titles) {
        const res = await request.post(API, { data: { title } });
        expect(res.status()).toBe(201);
        created.push(await res.json());
      }

      await page.goto('/');
      await page.getByPlaceholder('Search...').fill(`Reorder`);

      await expect(page.getByText('Clear search and filters to reorder all todos.').first()).toBeVisible();

      // Items are not draggable under a filter, so a drag cannot start and the
      // "reorder blocked" banner path in TodoList is not reachable from the browser.
      const items = page.locator('div[draggable]');
      await expect(items.filter({ hasText: titles[0] })).toHaveAttribute('draggable', 'false');
      await expect(items.filter({ hasText: titles[1] })).toHaveAttribute('draggable', 'false');

      await page.getByPlaceholder('Search...').fill('');
      await expect(items.filter({ hasText: titles[0] })).toHaveAttribute('draggable', 'true');
    } finally {
      for (const todo of created) await request.delete(`${API}/${todo.id}`);
    }
  });
});
