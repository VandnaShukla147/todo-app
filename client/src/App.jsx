import { useState, useEffect, useCallback } from 'react';
import { fetchTodos, createTodo, updateTodo, deleteTodo, reorderTodos } from './api/todos';
import TodoForm from './components/TodoForm';
import TodoList from './components/TodoList';
import FilterBar from './components/FilterBar';
import styles from './App.module.css';

export default function App() {
  const [todos, setTodos] = useState([]);
  const [filters, setFilters] = useState({ category: '', priority: '', search: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const loadTodos = useCallback(async () => {
    const data = await fetchTodos(filters);
    setTodos(data);
  }, [filters]);

  useEffect(() => {
    loadTodos();
  }, [loadTodos]);

  const handleCreate = async (data) => {
    try {
      await createTodo(data);
      setErrorMessage('');
      loadTodos();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
  };

  const handleUpdate = async (id, data) => {
    try {
      await updateTodo(id, data);
      setEditingTodo(null);
      setErrorMessage('');
      loadTodos();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTodo(id);
      setErrorMessage('');
      loadTodos();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
  };

  const handleToggle = async (todo) => {
    try {
      await updateTodo(todo.id, { completed: !todo.completed });
      setErrorMessage('');
      loadTodos();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
  };

  const handleReorder = async (orderedIds) => {
    try {
      await reorderTodos(orderedIds);
      setErrorMessage('');
      loadTodos();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
  };

  const categories = [...new Set(todos.map((t) => t.category).filter(Boolean))];

  return (
    <div className={styles.app}>
      <h1 className={styles.title}>Todo List</h1>
      {errorMessage ? (
        <div role="alert">
          {errorMessage}
        </div>
      ) : null}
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
