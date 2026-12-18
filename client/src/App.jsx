import { useState, useEffect, useCallback } from 'react';
import { describeError } from './api/http';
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
  const [error, setError] = useState('');

  const loadTodos = useCallback(async () => {
    try {
      const data = await fetchTodos(filters);
      setTodos(data);
    } catch (err) {
      setError(describeError(err));
    }
  }, [filters]);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  // Runs an API action; surfaces failures in the ErrorBanner (E1, TMSDLC-27).
  const run = async (fn) => {
    try {
      setError('');
      await fn();
      return true;
    } catch (err) {
      setError(describeError(err));
      return false;
    }
  };

  const handleCreate = async (data) => {
    await run(() => createTodo(data));
    loadTodos();
  };

  const handleUpdate = async (id, data) => {
    const ok = await run(() => updateTodo(id, data));
    if (ok) setEditingTodo(null);
    loadTodos();
  };

  const handleDelete = async (id) => {
    await run(() => deleteTodo(id));
    loadTodos();
  };

  const handleToggle = async (todo) => {
    await run(() => updateTodo(todo.id, { completed: !todo.completed }));
    loadTodos();
  };

  const handleReorder = async (orderedIds) => {
    await run(() => reorderTodos(orderedIds));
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
