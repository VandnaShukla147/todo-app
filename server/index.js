const express = require('express');
const cors = require('cors');
const todosRouter = require('./routes/todos');
const errorMiddleware = require('./middleware/error');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

app.use('/api/todos', todosRouter);

// 404 handler for unknown routes (standardized error envelope)
app.use((req, res) => {
  res.status(404).json({
    error: {
      message: 'Not Found',
      status: 404,
    },
  });
});

// Centralized error handler (must be after routes)
app.use(errorMiddleware);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
