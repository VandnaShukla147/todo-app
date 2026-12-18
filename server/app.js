const express = require('express');
const cors = require('cors');
const todosRouter = require('./routes/todos');
const { notFoundHandler, errorMiddleware } = require('./errors');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/todos', todosRouter);

app.use(notFoundHandler);
app.use(errorMiddleware);

module.exports = app;
