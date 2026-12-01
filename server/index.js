const express = require('express');
const cors = require('cors');
const todosRouter = require('./routes/todos');
const { isHttpError, errorEnvelope } = require('./lib/httpError');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

app.use('/api/todos', todosRouter);

/**
 * 404 handler after routes.
 * Returns JSON standard error envelope.
 */
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
});

/**
 * Centralized Express error-handling middleware.
 */
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (isHttpError && isHttpError(err)) {
    const status =
      Number.isInteger(err.status) && err.status >= 400 && err.status <= 599
        ? err.status
        : 500;

    const envelope = typeof errorEnvelope === 'function'
      ? errorEnvelope(err)
      : {
          error: {
            code: err.code || 'INTERNAL_ERROR',
            message: err.message || 'Internal Server Error',
          },
        };

    return res.status(status).json(envelope);
  }

  console.error(err);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal Server Error',
    },
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});