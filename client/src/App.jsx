import { useState, useEffect, useCallback } from 'react';
import { fetchTodos, createTodo, updateTodo, deleteTodo, reorderTodos } from './api/todos';
import TodoForm from './components/TodoForm';
import TodoList from './components/TodoList';
import FilterBar from './components/FilterBar';
import ErrorBanner from './components/ErrorBanner';
import styles from './App.module.css';

function isApiError(error) {
  if (!error || typeof error !== 'object') return false;
  return 'message' in error || 'status' in error || 'code' in error || 'response' in error;
}

function getErrorMessage(error) {
  if (!error) return 'Something went wrong. Please try again.';
  if (typeof error === 'string') return error;

  const anyErr = error;

  const candidate =
    anyErr?.message ||
    (typeof anyErr?.code === 'string' && anyErr.code.trim() ? `Error ${anyErr.code}: ${anyErr.message || ''}` : null) ||
    anyErr?.response?.data?.message ||
    anyErr?.response?.data?.error ||
    anyErr?.data?.message ||
    anyErr?.error ||
    anyErr?.statusText;

  if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();

  if (typeof anyErr?.code === 'string' && anyErr.code.trim()) return `Error ${anyErr.code}`;
  return 'Something went wrong. Please try again.';
}

export default function App() {
  const [todos, setTodos] = useState([]);
  const [filters, setFilters] = useState({ category: '', priority: '', search: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [error, setError] = useState(null);

  const dismissError = useCallback(() => setError(null), []);

  const setApiError = useCallback((err) => {
    const message =
      (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' && err.message.trim()) ||
      (typeof err === 'string' && err.trim()) ||
      (isApiError(err) ? getErrorMessage(err) : null) ||
      getErrorMessage(err);

    setError(message);
  }, []);

  const loadTodos = useCallback(async () => {
    try {
      const data = await fetchTodos(filters);
      setTodos(data);
      setError(null);
    } catch (e) {
      setApiError(e);
    }
  }, [filters, setApiError]);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  const handleCreate = async (data) => {
    try {
      await createTodo(data);
      setError(null);
      await loadTodos();
    } catch (e) {
      setApiError(e);
    }
  };

  const handleUpdate = async (id, data) => {
    try {
      await updateTodo(id, data);
      setEditingTodo(null);
      setError(null);
      await loadTodos();
    } catch (e) {
      // Don't clear edit mode on failure; allow user to retry or cancel.
      setApiError(e);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTodo(id);
      setError(null);
      await loadTodos();
    } catch (e) {
      setApiError(e);
    }
  };

  const handleToggle = async (todo) => {
    try {
      await updateTodo(todo.id, { completed: !todo.completed });
      setError(null);
      await loadTodos();
    } catch (e) {
      setApiError(e);
    }
  };

  const handleReorder = async (orderedIds) => {
    try {
      await reorderTodos(orderedIds);
      setError(null);
    } catch (e) {
      setApiError(e);
    } finally {
      try {
        const data = await fetchTodos(filters);
        setTodos(data);
      } catch (e) {
        setApiError(e);
      }
    }
  };

  const canReorder = !filters.category && !filters.priority && !filters.search.trim();
  const categories = [...new Set(todos.map((t) => t.category).filter(Boolean))];

  return (
    <div className={styles.app}>
      <h1 className={styles.title}>Todo List</h1>

      <ErrorBanner message={error} onDismiss={dismissError} />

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
        canReorder={canReorder}
      />
    </div>
  );
}