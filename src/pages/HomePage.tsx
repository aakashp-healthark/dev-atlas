import { Link } from 'react-router';
import { subjectStats } from '../app/lessonState';
import { subjectPath } from '../app/paths';
import { plannedSubjects, subjects } from '../content/registry';
import { useDocumentTitle } from '../engine/hooks';
import { useProgress } from '../engine/progress';
import ui from '../styles/ui.module.css';
import styles from './Pages.module.css';

export function HomePage() {
  useDocumentTitle('');
  const progress = useProgress();

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <p className={ui.eyebrow}>A personal learning atlas</p>
        <h1 className={styles.heroTitle}>Learn how software really works, by watching it work.</h1>
        <p className={ui.lead}>
          Step through diagrams one message at a time, predict what happens next, break things on
          purpose, and compare the alternatives with their trade-offs.
        </p>
      </section>

      <section aria-labelledby="subjects-heading">
        <h2 id="subjects-heading" className={styles.sectionTitle}>
          Subjects
        </h2>
        <ul className={styles.cardGrid}>
          {subjects.map((subject) => {
            const stats = subjectStats(subject, progress);
            return (
              <li key={subject.outline.id}>
                <Link to={subjectPath(subject.outline.id)} className={styles.card}>
                  <h3>{subject.outline.title}</h3>
                  <p>{subject.outline.summary}</p>
                  <p className={styles.cardMeta}>
                    {stats.written} of {stats.total} lessons written · {stats.completed} completed
                  </p>
                </Link>
              </li>
            );
          })}
          {plannedSubjects.map((planned) => (
            <li key={planned.title}>
              <div className={`${styles.card} ${styles.cardPlanned}`}>
                <h3>{planned.title}</h3>
                <p>{planned.summary}</p>
                <p className={styles.cardMeta}>Later</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
