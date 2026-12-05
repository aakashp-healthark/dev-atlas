import { Link } from 'react-router';
import { useDocumentTitle } from '../engine/hooks';
import ui from '../styles/ui.module.css';
import styles from './Pages.module.css';

export function NotFoundPage() {
  useDocumentTitle('Not found');
  return (
    <div className={styles.page}>
      <div className={styles.docHead}>
        <div>Dev Atlas</div>
        <div>Status: 404</div>
      </div>
      <h1 className={styles.title}>This page does not exist</h1>
      <p className={styles.subtitle}>The link may be wrong, or the lesson may have moved.</p>
      <p className={styles.actions}>
        <Link to="/" className={ui.primary}>
          Back to all subjects
        </Link>
      </p>
    </div>
  );
}
