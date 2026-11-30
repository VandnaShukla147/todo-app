import { useState, useEffect, useCallback } from 'react';
import { fetchTodos, createTodo, updateTodo, deleteTodo, reorderTodos } from './api/todos';
import TodoForm from './components/TodoForm';
import TodoList from './components/TodoList';
import FilterBar from './components/FilterBar';
import styles from './App.module.css';

function isApiError(error) {
  if (!error || typeof error !== 'object') return false;
  return (
    'message' in error ||
    'status' in error ||
    'code' in error ||
    'response' in error
  );
}

function getErrorMessage(error) {
  if (!error) return 'Something went wrong. Please try again.';
  if (typeof error === 'string') return error;

  const anyErr = error;

  // Common patterns (custom ApiError, fetch wrappers, axios-like)
  const candidate =
    anyErr?.message ||
    anyErr?.response?.data?.message ||
    anyErr?.response?.data?.error ||
    anyErr?.data?.message ||
    anyErr?.error ||
    anyErr?.statusText;

  if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  return 'Something went wrong. Please try again.';
}

function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div role="alert" aria-live="polite" className={styles.errorBanner}>
      <div className={styles.errorBannerContent}>
        <span className={styles.errorBannerMessage}>{message}</span>
        {typeof onDismiss === 'function' && (
          <button
            type="button"
            className={styles.errorBannerDismiss}
            onClick={onDismiss}
            aria-label="Dismiss error"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [todos, setTodos] = useState([]);
  const [filters, setFilters] = useState({ category: '', priority: '', search: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [error, setError] = useState('');

  const loadTodos = useCallback(async () => {
    try {
      const data = await fetchTodos(filters);
      setTodos(data);
      setError('');
    } catch (e) {
      if (isApiError(e)) setError(getErrorMessage(e));
      else setError('Something went wrong. Please try again.');
    }
  }, [filters]);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  const handleCreate = async (data) => {
    try {
      await createTodo(data);
      setError('');
    } catch (e) {
      if (isApiError(e)) setError(getErrorMessage(e));
      else setError('Something went wrong. Please try again.');
    }
    loadTodos();
  };

  const handleUpdate = async (id, data) => {
    try {
      await updateTodo(id, data);
      setEditingTodo(null);
      setError('');
    } catch (e) {
      if (isApiError(e)) setError(getErrorMessage(e));
      else setError('Something went wrong. Please try again.');
    }
    loadTodos();
  };

  const handleDelete = async (id) => {
    try {
      await deleteTodo(id);
      setError('');
    } catch (e) {
      if (isApiError(e)) setError(getErrorMessage(e));
      else setError('Something went wrong. Please try again.');
    }
    loadTodos();
  };

  const handleToggle = async (todo) => {
    try {
      await updateTodo(todo.id, { completed: !todo.completed });
      setError('');
    } catch (e) {
      if (isApiError(e)) setError(getErrorMessage(e));
      else setError('Something went wrong. Please try again.');
    }
    loadTodos();
  };

  const handleReorder = async (orderedIds) => {
    try {
      await reorderTodos(orderedIds);
      setError('');
    } catch (e) {
      if (isApiError(e)) setError(getErrorMessage(e));
      else setError('Something went wrong. Please try again.');
    }
    loadTodos();
  };

  const categories = [...new Set(todos.map((t) => t.category).filter(Boolean))];

  return (
    <div className={styles.app}>
      <h1 className={styles.title}>Todo List</h1>
      <ErrorBanner message={error} onDismiss={() => setError('')} />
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