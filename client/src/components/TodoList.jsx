import { useRef } from 'react';
import TodoItem from './TodoItem';
import styles from './TodoList.module.css';

export default function TodoList({
  todos,
  onToggle,
  onDelete,
  onEdit,
  onReorder,
  canReorder = true,
  onReorderBlocked,
}) {
  const dragItem = useRef(null);
  const dragOverItem = useRef(null);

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

    // If the user actually attempted to move an item but reordering is disabled,
    // notify the parent so it can show a visible error.
    if (from !== null && to !== null && from !== to && !canReorder) {
      if (typeof onReorderBlocked === 'function') {
        onReorderBlocked('Clear search and filters to reorder all todos.');
      }
      return;
    }

    if (!canReorder || from === null || to === null || from === to) return;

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
        <p className={styles.reorderHint}>
          Clear search and filters to reorder all todos.
        </p>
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