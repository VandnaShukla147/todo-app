import { useRef } from 'react';
import TodoItem from './TodoItem';
import styles from './TodoList.module.css';

export default function TodoList({
  todos,
  onToggle,
  onDelete,
  onEdit,
  onReorder,
  onReorderError,
  onError,
  canReorder = true,
}) {
  const dragItem = useRef(null);
  const dragOverItem = useRef(null);

  const REORDER_DISABLED_MESSAGE = 'Clear search and filters to reorder all todos.';

  const emitReorderError = (message) => {
    if (typeof onReorderError === 'function') onReorderError(message);
    if (typeof onError === 'function') onError(message);
  };

  const handleDragStart = (index) => {
    dragItem.current = index;
    dragOverItem.current = null;
  };

  const handleDragEnter = (index) => {
    dragOverItem.current = index;
  };

  const handleDragEnd = () => {
    const from = dragItem.current;
    const to = dragOverItem.current;

    dragItem.current = null;
    dragOverItem.current = null;

    if (from === null || to === null || from === to) return;

    if (!canReorder) {
      emitReorderError(REORDER_DISABLED_MESSAGE);
      return;
    }

    const reordered = [...todos];
    const [removed] = reordered.splice(from, 1);
    reordered.splice(to, 0, removed);
    onReorder(reordered.map((t) => t.id));
  };

  if (todos.length === 0) {
    return <p className={styles.empty}>No todos yet. Add one above!</p>;
  }

  return (
    <div className={styles.list}>
      {!canReorder && (
        <p className={styles.reorderHint}>{REORDER_DISABLED_MESSAGE}</p>
      )}
      {todos.map((todo, index) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onDelete={onDelete}
          onEdit={onEdit}
          draggable={canReorder}
          dragHandlers={
            canReorder
              ? {
                  onDragStart: () => handleDragStart(index),
                  onDragEnter: () => handleDragEnter(index),
                  onDragEnd: handleDragEnd,
                  onDragOver: (e) => e.preventDefault(),
                }
              : {
                  onDragStart: () => handleDragStart(index),
                  onDragEnter: () => handleDragEnter(index),
                  onDragEnd: handleDragEnd,
                  onDragOver: (e) => e.preventDefault(),
                }
          }
        />
      ))}
    </div>
  );
}