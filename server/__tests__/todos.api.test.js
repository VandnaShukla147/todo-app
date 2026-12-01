const request = require('supertest');

const app = require('../index');
const db = require('../db');

async function resetDb() {
  await db('todos').del();
  // Ensure autoincrement ids reset for deterministic tests (SQLite)
  await db.raw("DELETE FROM sqlite_sequence WHERE name='todos'");
}

describe('Todos API (Phase 1 safety tests)', () => {
  beforeEach(async () => {
    await resetDb();
  });

  it('returns 400 BAD_REQUEST envelope for invalid GET /api/todos query params (priority)', async () => {
    const res = await request(app).get('/api/todos?priority=bogus');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('rejects whitespace-only title on PUT /api/todos/:id', async () => {
    const created = await request(app)
      .post('/api/todos')
      .send({ title: 'Test Todo', category: '', priority: 'medium' });

    expect(created.status).toBe(201);
    const id = created.body.id;

    const res = await request(app).put(`/api/todos/${id}`).send({ title: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('reorder returns 400 BAD_REQUEST for unknown ids and does not partially apply changes (atomicity)', async () => {
    const t1 = await request(app)
      .post('/api/todos')
      .send({ title: 'Seed A', category: '', priority: 'low' });
    const t2 = await request(app)
      .post('/api/todos')
      .send({ title: 'Seed B', category: '', priority: 'low' });

    expect(t1.status).toBe(201);
    expect(t2.status).toBe(201);

    // Capture original ordering (as returned by API)
    const before = await request(app).get('/api/todos');
    expect(before.status).toBe(200);

    const res = await request(app)
      .put('/api/todos/reorder')
      .send({ orderedIds: [t2.body.id, 99999999, t1.body.id] });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatchObject({
      code: 'BAD_REQUEST',
    });

    // Ensure no partial reordering occurred
    const after = await request(app).get('/api/todos');
    expect(after.status).toBe(200);
    expect(after.body).toEqual(before.body);
  });

  it('reorder success payload stays backward compatible', async () => {
    const t1 = await request(app)
      .post('/api/todos')
      .send({ title: 'Order A', category: '', priority: 'medium' });
    const t2 = await request(app)
      .post('/api/todos')
      .send({ title: 'Order B', category: '', priority: 'medium' });

    expect(t1.status).toBe(201);
    expect(t2.status).toBe(201);

    const res = await request(app)
      .put('/api/todos/reorder')
      .send({ orderedIds: [t2.body.id, t1.body.id] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });
  });
});