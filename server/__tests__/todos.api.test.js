const request = require('supertest');
const path = require('path');

// Ensure the server uses an isolated DB file for tests
process.env.TODO_DB_PATH = path.join(__dirname, 'todos.test.db');

const app = require('../index');
const db = require('../db');

afterAll(() => {
  try {
    db.close();
  } catch (e) {
    // ignore
  }
});

afterEach(() => {
  db.exec('DELETE FROM todos;');
});

describe('Todos API (regression)', () => {
  test('POST /api/todos requires title and returns standardized error schema', async () => {
    const res = await request(app).post('/api/todos').send({ title: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: [{ field: 'title', message: 'Title is required' }],
      },
    });
  });

  test('POST normalizes priority and creates todo', async () => {
    const res = await request(app)
      .post('/api/todos')
      .send({ title: 'Buy milk', priority: 'HIGH', category: '  Home  ' });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Buy milk');
    expect(res.body.priority).toBe('high');
    expect(res.body.category).toBe('Home');
  });

  test('PUT /api/todos/:id rejects empty title update', async () => {
    const created = await request(app).post('/api/todos').send({ title: 'A' });
    const id = created.body.id;

    const res = await request(app).put(`/api/todos/${id}`).send({ title: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('PUT /api/todos/reorder rejects duplicates', async () => {
    const a = await request(app).post('/api/todos').send({ title: 'A' });
    const b = await request(app).post('/api/todos').send({ title: 'B' });

    const res = await request(app)
      .put('/api/todos/reorder')
      .send({ orderedIds: [a.body.id, a.body.id, b.body.id] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('PUT /api/todos/reorder enforces full set completeness', async () => {
    const a = await request(app).post('/api/todos').send({ title: 'A' });
    const b = await request(app).post('/api/todos').send({ title: 'B' });

    const res = await request(app).put('/api/todos/reorder').send({ orderedIds: [a.body.id] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('orderedIds');
  });
});
