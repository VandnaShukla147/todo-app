import styles from './ErrorBanner.module.css';

export default function ErrorBanner({ error, onDismiss }) {
  if (!error) return null;

  const title = error.code ? `${error.code}` : 'Error';

  return (
    <div className={styles.banner} role="alert" aria-live="polite">
      <div className={styles.header}>
        <strong className={styles.title}>{title}</strong>
        {onDismiss ? (
          <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Dismiss error">
            ×
          </button>
        ) : null}
      </div>
      <div className={styles.message}>{error.message}</div>
    </div>
  );
}
