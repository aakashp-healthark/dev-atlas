import { Link, Outlet, useLocation } from 'react-router';
import { getSubject, locateLesson } from '../content/registry';
import { setTheme, useTheme } from '../engine/theme';
import { Icon } from '../ui/Icon';
import styles from './Layout.module.css';
import { partNumber } from './numbering';
import { subjectPath } from './paths';

function ThemeToggle() {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className={styles.themeToggle}
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
    </button>
  );
}

/** Where the reader is, as a running head: subject, part, lesson. */
function Whereabouts() {
  const [subjectId, lessonId] = useLocation().pathname.split('/').filter(Boolean);
  const subject = getSubject(subjectId);
  if (!subject) return null;
  const location = locateLesson(subject, lessonId);
  return (
    <nav className={styles.where} aria-label="Breadcrumb">
      <Link to={subjectPath(subject.outline.id)}>{subject.outline.title}</Link>
      {location && (
        <>
          <span className={styles.sep} aria-hidden="true">
            ·
          </span>
          <span className={styles.wherePart}>
            Part {partNumber(location.part)}
            <span className={styles.wherePartTitle}>: {location.part.title}</span>
          </span>
          <span className={styles.sep} aria-hidden="true">
            ·
          </span>
          <span className={styles.whereLesson}>{location.stub.title}</span>
        </>
      )}
    </nav>
  );
}

export function Layout() {
  return (
    <div className={styles.app}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <header className={styles.head}>
        <Link to="/" className={styles.brand}>
          Dev Atlas
        </Link>
        <Whereabouts />
        <ThemeToggle />
      </header>
      <main id="main" className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
