const express = require('express');
const cors = require('cors');
const todosRouter = require('./routes/todos');

const app = express();
const PORT = 3001;

app.use(cors());

app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);

// JSON parse error handler
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid JSON request body',
      },
    });
  }
  return next(err);
});

app.use('/api/todos', todosRouter);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
      details: {
        path: req.originalUrl,
        method: req.method,
      },
    },
  });
});

function statusToCode(status) {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 422:
      return 'UNPROCESSABLE_ENTITY';
    default:
      return 'INTERNAL_SERVER_ERROR';
  }
}

// Centralized error middleware
app.use((err, req, res, next) => {
  const isObject = err && typeof err === 'object';

  const status = isObject && Number.isInteger(err.status) ? err.status : 500;
  const isServerError = status >= 500;

  const providedCode = isObject && typeof err.code === 'string' ? err.code : undefined;
  const code = providedCode || statusToCode(status);

  const providedMessage = isObject && typeof err.message === 'string' ? err.message : undefined;
  const message = !isServerError
    ? providedMessage || 'Error'
    : 'Internal Server Error';

  const providedDetails = isObject && err.details !== undefined ? err.details : undefined;

  const envelope = {
    error: {
      code,
      message,
    },
  };

  if (!isServerError && providedDetails !== undefined) {
    envelope.error.details = providedDetails;
  }

  res.status(status).json(envelope);
});

module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}