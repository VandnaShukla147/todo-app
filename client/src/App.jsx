import { useState, useEffect, useCallback } from 'react';
import { fetchTodos, createTodo, updateTodo, deleteTodo, reorderTodos } from './api/todos';
import TodoForm from './components/TodoForm';
import TodoList from './components/TodoList';
import FilterBar from './components/FilterBar';
import ErrorBanner from './components/ErrorBanner';
import styles from './App.module.css';

function formatValidationFields(fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return '';
  const entries = Object.entries(fields)
    .map(([key, value]) => {
      if (value == null) return null;
      const str = Array.isArray(value)
        ? value.filter(Boolean).join(', ')
        : typeof value === 'string'
          ? value.trim()
          : String(value);
      if (!str) return null;
      return `${key}: ${str}`;
    })
    .filter(Boolean);

  return entries.length ? `Validation: ${entries.join('; ')}` : '';
}

function formatIdList(prefix, ids) {
  if (!Array.isArray(ids) || ids.length === 0) return '';
  const normalized = ids
    .map((x) => (typeof x === 'string' || typeof x === 'number' ? String(x) : ''))
    .map((s) => s.trim())
    .filter(Boolean);

  return normalized.length ? `${prefix}: ${normalized.join(',')}` : '';
}

function safeTrimString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function messageAlreadyIncludesCode(message, code) {
  const m = safeTrimString(message);
  const c = safeTrimString(code);
  if (!m || !c) return false;
  // Common patterns: "CODE: ..." or "[CODE] ..." or starts with "CODE " etc.
  const normalizedMessageStart = m.slice(0, Math.min(m.length, c.length + 4)).toUpperCase();
  const normalizedCode = c.toUpperCase();

  return (
    normalizedMessageStart.startsWith(`${normalizedCode}:`) ||
    normalizedMessageStart.startsWith(`${normalizedCode} -`) ||
    normalizedMessageStart.startsWith(`${normalizedCode} `) ||
    normalizedMessageStart.startsWith(`[${normalizedCode}]`) ||
    normalizedMessageStart.startsWith(`(${normalizedCode})`)
  );
}

function toErrorMessage(error) {
  // Backward compatibility: preserve behavior for plain strings.
  if (typeof error === 'string' && error.trim()) return error.trim();

  // Prefer ApiError.message when present (but still handle generic Error instances).
  let message = '';
  let code = '';
  let details;

  if (error && typeof error === 'object') {
    if ('message' in error) message = safeTrimString(error.message);
    if ('code' in error) code = safeTrimString(error.code);
    if ('details' in error) details = error.details;
  }

  const parts = [];

  if (message) {
    if (code && !messageAlreadyIncludesCode(message, code)) {
      // Only add code when it adds clarity (i.e., not already included).
      parts.push(`${code}: ${message}`);
    } else {
      parts.push(message);
    }
  }

  if (details && typeof details === 'object') {
    const validationSummary = formatValidationFields(details.fields);
    if (validationSummary) parts.push(validationSummary);

    const unknownIds = formatIdList('Unknown IDs', details.unknownIds);
    if (unknownIds) parts.push(unknownIds);

    const missingIds = formatIdList('Missing IDs', details.missingIds);
    if (missingIds) parts.push(missingIds);
  }

  if (parts.length) return parts.join(' | ');

  // Backward compatibility: unknown errors.
  return 'Something went wrong. Please try again.';
}

export default function App() {
  const [todos, setTodos] = useState([]);
  const [filters, setFilters] = useState({ category: '', priority: '', search: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [error, setError] = useState(null);

  const dismissError = useCallback(() => setError(null), []);

  const setApiError = useCallback((err) => {
    setError(toErrorMessage(err));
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
      // Refresh server truth without clearing a reorder error on a successful GET.
      try {
        const data = await fetchTodos(filters);
        setTodos(data);
      } catch (e) {
        setApiError(e);
      }
    }
  };

  const handleReorderBlocked = useCallback((message) => {
    setError(message || 'Clear search and filters to reorder all todos.');
  }, []);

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
        onReorderBlocked={handleReorderBlocked}
        canReorder={canReorder}
      />
    </div>
  );
}