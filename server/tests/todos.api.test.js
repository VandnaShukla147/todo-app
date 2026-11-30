const request = require('supertest');
const app = require('../index');
const db = require('../db');

function resetDb() {
  db.prepare('DELETE FROM todos').run();
  // reset autoincrement is not necessary for behavior tests
}

describe('Phase 1: /api/todos validation, errors, reorder', () => {
  beforeEach(() => {
    resetDb();
  });

  test('POST /api/todos requires non-empty title', async () => {
    const res = await request(app).post('/api/todos').send({ title: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('PUT /api/todos/:id rejects invalid id', async () => {
    const res = await request(app).put('/api/todos/abc').send({ title: 'X' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'id must be a positive integer' });
  });

  test('PUT /api/todos/:id rejects blank title update', async () => {
    const created = await request(app).post('/api/todos').send({ title: 'Task' });
    const id = created.body.id;

    const res = await request(app).put(`/api/todos/${id}`).send({ title: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('PUT /api/todos/:id completed must be boolean or 0/1', async () => {
    const created = await request(app).post('/api/todos').send({ title: 'Task' });
    const id = created.body.id;

    const res = await request(app).put(`/api/todos/${id}`).send({ completed: 'false' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'completed must be a boolean or 0/1' });
  });

  test('PUT /api/todos/reorder requires full unique id set', async () => {
    const a = await request(app).post('/api/todos').send({ title: 'A' });
    const b = await request(app).post('/api/todos').send({ title: 'B' });

    // missing one id
    const res = await request(app)
      .put('/api/todos/reorder')
      .send({ orderedIds: [a.body.id] });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');

    // ensure order unchanged / both still present
    const list = await request(app).get('/api/todos');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);
  });

  test('PUT /api/todos/reorder applies contiguous sort_order', async () => {
    const a = await request(app).post('/api/todos').send({ title: 'A' });
    const b = await request(app).post('/api/todos').send({ title: 'B' });
    const c = await request(app).post('/api/todos').send({ title: 'C' });

    const res = await request(app)
      .put('/api/todos/reorder')
      .send({ orderedIds: [c.body.id, a.body.id, b.body.id] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });

    const list = await request(app).get('/api/todos');
    expect(list.body.map((t) => t.id)).toEqual([c.body.id, a.body.id, b.body.id]);
  });
});
