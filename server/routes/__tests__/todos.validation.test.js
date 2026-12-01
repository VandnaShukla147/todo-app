/*
  Lightweight route-level tests for validation and safe reorder.
  Uses node:test and a minimal HTTP request helper against an ephemeral server.
*/

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const Module = require('node:module');

const testDatabases = [];
test.after(() => {
  testDatabases.forEach((db) => db.close());
});

function requestJson(server, method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const opts = {
      method,
      port: server.address().port,
      path,
      headers: {
        ...(data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {}),
      },
    };

    const req = http.request(opts, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json;
        try {
          json = text ? JSON.parse(text) : null;
        } catch (e) {
          return reject(e);
        }
        resolve({ status: res.statusCode, json });
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function requestRaw(server, method, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body != null ? Buffer.from(String(body)) : null;
    const opts = {
      method,
      port: server.address().port,
      path,
      headers: {
        ...(data ? { 'Content-Length': data.length } : {}),
        ...headers,
      },
    };

    const req = http.request(opts, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json;
        try {
          json = text ? JSON.parse(text) : null;
        } catch (e) {
          return reject(e);
        }
        resolve({ status: res.statusCode, json });
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function createAppWithInMemoryDb() {
  // Create a fresh better-sqlite3 in-memory DB for each test app.
  const Database = require('better-sqlite3');
  const db = new Database(':memory:');
  testDatabases.push(db);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      category TEXT DEFAULT '',
      priority TEXT DEFAULT 'medium',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Seed
  db.prepare('INSERT INTO todos (title, category, priority, sort_order) VALUES (?, ?, ?, ?)').run(
    'a',
    '',
    'medium',
    0
  );
  db.prepare('INSERT INTO todos (title, category, priority, sort_order) VALUES (?, ?, ?, ?)').run(
    'b',
    '',
    'medium',
    1
  );

  // Inject this test's database while loading the real server app, then restore.
  const dbPath = require.resolve('../../db');
  const indexPath = require.resolve('../../index');
  const todosRouterPath = require.resolve('../../routes/todos');

  const originalDbModule = require.cache[dbPath];
  const originalIndexModule = require.cache[indexPath];
  const originalTodosRouterModule = require.cache[todosRouterPath];

  // Ensure we load fresh modules for each test app so they bind to this DB.
  // This avoids cached routers closing over a previous db instance.
  delete require.cache[todosRouterPath];
  delete require.cache[indexPath];
  delete require.cache[dbPath];

  const injectedDbModule = new Module(dbPath);
  injectedDbModule.exports = db;
  injectedDbModule.loaded = true;
  require.cache[dbPath] = injectedDbModule;

  const serverIndex = require('../../index');
  const app = serverIndex?.app || serverIndex;

  if (originalDbModule) require.cache[dbPath] = originalDbModule;
  else delete require.cache[dbPath];
  if (originalIndexModule) require.cache[indexPath] = originalIndexModule;
  else delete require.cache[indexPath];
  if (originalTodosRouterModule) require.cache[todosRouterPath] = originalTodosRouterModule;
  else delete require.cache[todosRouterPath];

  return { app, db };
}

test('POST /api/todos rejects blank title with 400 and consistent error payload', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'POST', '/api/todos', { title: '   ' });
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
  } finally {
    server.close();
  }
});

test('POST /api/todos returns 400 BAD_REQUEST with message for invalid JSON body', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestRaw(
      server,
      'POST',
      '/api/todos',
      '{"title": "x",',
      { 'Content-Type': 'application/json' }
    );
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
    assert.equal(res.json.error.message, 'Invalid JSON request body');
  } finally {
    server.close();
  }
});

test('POST /api/todos normalizes priority casing', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'POST', '/api/todos', { title: 'x', priority: 'HIGH' });
    assert.equal(res.status, 201);
    assert.equal(res.json.priority, 'high');
  } finally {
    server.close();
  }
});

test('POST /api/todos rejects a non-string priority instead of defaulting it', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'POST', '/api/todos', { title: 'x', priority: 5 });
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
    assert.equal(res.json.error.details.fields.priority, 'must be one of: low, medium, high');
  } finally {
    server.close();
  }
});

test('POST /api/todos trims category and preserves an empty category', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'POST', '/api/todos', { title: '  x  ', category: '  Work  ' });
    assert.equal(res.status, 201);
    assert.equal(res.json.title, 'x');
    assert.equal(res.json.category, 'Work');
  } finally {
    server.close();
  }
});

test('POST /api/todos rejects a non-string category', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'POST', '/api/todos', { title: 'x', category: 123 });
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
    assert.equal(res.json.error.details.fields.category, 'must be a string');
  } finally {
    server.close();
  }
});

test('GET /api/todos rejects repeated search parameters', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'GET', '/api/todos?search=one&search=two');
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
    assert.equal(res.json.error.details.fields.search, 'must be a string');
  } finally {
    server.close();
  }
});

test('GET /api/todos rejects unknown query parameters', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'GET', '/api/todos?foo=bar');
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
    assert.equal(res.json.error.details.fields.foo, 'unknown query parameter');
  } finally {
    server.close();
  }
});

test('GET /api/todos rejects another unknown query parameter', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'GET', '/api/todos?unexpected=1');
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
    assert.ok(res.json.error?.details?.fields?.unexpected);
  } finally {
    server.close();
  }
});

test('PUT /api/todos/reorder rejects duplicates', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'PUT', '/api/todos/reorder', { orderedIds: [1, 1] });
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
  } finally {
    server.close();
  }
});

test('PUT /api/todos/:id rejects a malformed numeric id', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'PUT', '/api/todos/1junk', { title: 'x' });
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
  } finally {
    server.close();
  }
});

test('PUT /api/todos/reorder rejects missing ids with 409 CONFLICT', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'PUT', '/api/todos/reorder', { orderedIds: [1] });
    assert.equal(res.status, 409);
    assert.equal(res.json.error.code, 'CONFLICT');
    assert.deepEqual(res.json.error.details.missingIds, [2]);
  } finally {
    server.close();
  }
});

test('PUT /api/todos/reorder rejects unknown ids with 400 BAD_REQUEST', async () => {
  const { app } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'PUT', '/api/todos/reorder', { orderedIds: [1, 99] });
    assert.equal(res.status, 400);
    assert.equal(res.json.error.code, 'BAD_REQUEST');
    assert.deepEqual(res.json.error.details.unknownIds, [99]);
  } finally {
    server.close();
  }
});

test('PUT /api/todos/reorder accepts full set and persists sort_order', async () => {
  const { app, db } = createAppWithInMemoryDb();
  const server = app.listen(0);
  try {
    const res = await requestJson(server, 'PUT', '/api/todos/reorder', { orderedIds: [2, 1] });
    assert.equal(res.status, 200);

    const rows = db.prepare('SELECT id, sort_order FROM todos ORDER BY sort_order ASC').all();
    assert.deepEqual(rows, [
      { id: 2, sort_order: 0 },
      { id: 1, sort_order: 1 },
    ]);
  } finally {
    server.close();
  }
});