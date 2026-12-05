import { Link } from 'react-router';
import { useDocumentTitle } from '../engine/hooks';
import ui from '../styles/ui.module.css';
import styles from './Pages.module.css';

export function NotFoundPage() {
  useDocumentTitle('Not found');
  return (
    <div className={`${styles.page} ${styles.narrow}`}>
      <p className={ui.eyebrow}>404</p>
      <h1 className={styles.pageTitle}>This page does not exist</h1>
      <p className={ui.lead}>The link may be wrong, or the lesson may have moved.</p>
      <p>
        <Link to="/" className={ui.primary}>
          Back to all subjects
        </Link>
      </p>
    </div>
  );
}
