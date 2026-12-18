import styles from './ErrorBanner.module.css';

export default function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className={styles.banner} role="alert" data-testid="error-banner">
      <span>{message}</span>
      <button type="button" className={styles.close} onClick={onDismiss} aria-label="Dismiss error">
        x
      </button>
    </div>
  );
}
