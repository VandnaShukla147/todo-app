const request = require('supertest');

// server/index.js does not export the app; for tests we create a small app instance
// that mounts the real router and uses the same error middleware implementation.
const express = require('express');
const cors = require('cors');

const todosRouter = require('../routes/todos');
const { isHttpError, errorEnvelope } = require('../lib/httpError');

function createTestApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/todos', todosRouter);

  // 404 handler (mirrors production)
  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  // Error handler (mirrors production)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (isHttpError(err)) {
      return res.status(err.status).json(errorEnvelope(err));
    }

    // Do not leak internals
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal Server Error',
      },
    });
  });

  return app;
}

describe('Todos API (Phase 1 safety tests)', () => {
  const app = createTestApp();

  it('returns 400 BAD_REQUEST envelope for invalid GET /api/todos query params (priority)', async () => {
    const res = await request(app).get('/api/todos?priority=bogus');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('rejects whitespace-only title on PUT /api/todos/:id', async () => {
    // create a todo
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

  it('reorder returns 400 BAD_REQUEST for unknown ids', async () => {
    // create a todo so table is not empty
    const created = await request(app)
      .post('/api/todos')
      .send({ title: 'Reorder Seed', category: '', priority: 'low' });
    expect(created.status).toBe(201);

    const res = await request(app)
      .put('/api/todos/reorder')
      .send({ orderedIds: [99999999] });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatchObject({
      code: 'BAD_REQUEST',
    });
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
