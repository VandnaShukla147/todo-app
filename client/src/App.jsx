import { useState, useEffect, useCallback } from 'react';
import { fetchTodos, createTodo, updateTodo, deleteTodo, reorderTodos } from './api/todos';
import TodoForm from './components/TodoForm';
import TodoList from './components/TodoList';
import FilterBar from './components/FilterBar';
import ErrorBanner from './components/ErrorBanner';
import styles from './App.module.css';

export default function App() {
  const [todos, setTodos] = useState([]);
  const [filters, setFilters] = useState({ category: '', priority: '', search: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [apiError, setApiError] = useState(null);

  const toApiErrorState = (err) => {
    if (err && typeof err === 'object' && 'message' in err && 'code' in err) {
      return { message: err.message, code: err.code };
    }
    return { message: 'Unexpected error' };
  };

  const loadTodos = useCallback(async () => {
    try {
      const data = await fetchTodos(filters);
      setTodos(data);
      setApiError(null);
    } catch (err) {
      setApiError(toApiErrorState(err));
    }
  }, [filters]);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  const handleCreate = async (data) => {
    try {
      await createTodo(data);
      setApiError(null);
      loadTodos();
    } catch (err) {
      setApiError(toApiErrorState(err));
    }
  };

  const handleUpdate = async (id, data) => {
    try {
      await updateTodo(id, data);
      setEditingTodo(null);
      setApiError(null);
      loadTodos();
    } catch (err) {
      setApiError(toApiErrorState(err));
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTodo(id);
      setApiError(null);
      loadTodos();
    } catch (err) {
      setApiError(toApiErrorState(err));
    }
  };

  const handleToggle = async (todo) => {
    try {
      await updateTodo(todo.id, { completed: !todo.completed });
      setApiError(null);
      loadTodos();
    } catch (err) {
      setApiError(toApiErrorState(err));
    }
  };

  const handleReorder = async (orderedIds) => {
    try {
      await reorderTodos(orderedIds);
      setApiError(null);
      loadTodos();
    } catch (err) {
      setApiError(toApiErrorState(err));
    }
  };

  const categories = [...new Set(todos.map((t) => t.category).filter(Boolean))];

  return (
    <div className={styles.app}>
      <h1 className={styles.title}>Todo List</h1>
      {apiError ? <ErrorBanner error={apiError} onDismiss={() => setApiError(null)} /> : null}
      <TodoForm
        onSubmit={editingTodo ? (data) => handleUpdate(editingTodo.id, data) : handleCreate}
        editingTodo={editingTodo}
        onCancel={() => setEditingTodo(null)}
      />
      <FilterBar filters={filters} onChange={setFilters} categories={categories} />
      <TodoList
        todos={todos}
        onToggle={handleToggle}
        onDelete={handleDelete}
        onEdit={setEditingTodo}
        onReorder={handleReorder}
      />
    </div>
  );
}