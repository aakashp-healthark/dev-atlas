import { Link } from 'react-router';
import { subjectStats } from '../app/lessonState';
import { subjectPath } from '../app/paths';
import { plannedSubjects, subjects } from '../content/registry';
import { useDocumentTitle } from '../engine/hooks';
import { useProgress } from '../engine/progress';
import styles from './Pages.module.css';

const principles = [
  'Watch it run. Every lesson is built around one live simulation, driven by a tested model.',
  'Predict, then check. Steps ask what will happen before you play it.',
  'Short steps, depth on demand. Tables, code and raw HTTP wait behind “Go deeper”.',
  'Sourced. Each step cites the standards and documentation it rests on.',
];

export function HomePage() {
  useDocumentTitle('');
  const progress = useProgress();

  return (
    <div className={styles.page}>
      <div className={styles.docHead}>
        <div>
          Dev Atlas
          <br />A personal learning atlas
        </div>
        <div>
          {subjects.length} subject{subjects.length === 1 ? '' : 's'} written
          <br />
          Status: living document
        </div>
      </div>

      <h1 className={styles.title}>Learn how software works by watching it run</h1>
      <p className={styles.subtitle}>
        Interactive lessons where you change the inputs, play the flow, and see why each request
        succeeds or fails.
      </p>

      <section className={styles.section} aria-labelledby="subjects-heading">
        <h2 id="subjects-heading" className={styles.sectionTitle}>
          <span className={styles.sectionNum}>1.</span>Subjects
        </h2>
        <ol className={styles.list}>
          {subjects.map((subject, i) => {
            const stats = subjectStats(subject, progress);
            return (
              <li key={subject.outline.id}>
                <Link to={subjectPath(subject.outline.id)} className={styles.row}>
                  <span className={styles.rowNum}>1.{i + 1}</span>
                  <span className={styles.rowTitle}>
                    {subject.outline.title}
                    <span className={styles.rowSummary}>{subject.outline.summary}</span>
                  </span>
                  <span className={styles.leader} aria-hidden="true" />
                  <span className={styles.rowMeta}>
                    {stats.written} of {stats.total} written · {stats.completed} done
                  </span>
                </Link>
              </li>
            );
          })}
          {plannedSubjects.map((planned, i) => (
            <li key={planned.title}>
              <div className={styles.row} data-planned>
                <span className={styles.rowNum}>1.{subjects.length + i + 1}</span>
                <span className={styles.rowTitle}>
                  {planned.title}
                  <span className={styles.rowSummary}>{planned.summary}</span>
                </span>
                <span className={styles.leader} aria-hidden="true" />
                <span className={styles.rowMeta}>planned</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.section} aria-labelledby="how-heading">
        <h2 id="how-heading" className={styles.sectionTitle}>
          <span className={styles.sectionNum}>2.</span>How the lessons work
        </h2>
        <ol className={styles.principles}>
          {principles.map((text, i) => (
            <li key={i}>
              <span className={styles.principleNum}>2.{i + 1}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
