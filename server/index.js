const express = require('express');
const cors = require('cors');
const todosRouter = require('./routes/todos');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/todos', todosRouter);

// Unknown /api routes -> consistent JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Centralized JSON error handler (must be registered after routes)
app.use((err, req, res, next) => {
  // eslint-disable-next-line no-unused-vars
  const _next = next;
  const status = err?.statusCode || err?.status || 500;
  const message = err?.message || 'Internal Server Error';

  if (res.headersSent) return;
  res.status(status).json({ error: message });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
