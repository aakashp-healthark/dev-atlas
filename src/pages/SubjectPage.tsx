import { Link, useParams } from 'react-router';
import { lessonState, lessonStateLabels, subjectStats, type LessonState } from '../app/lessonState';
import { lessonPath } from '../app/paths';
import { getSubject, locateLesson } from '../content/registry';
import { useDocumentTitle } from '../engine/hooks';
import { useProgress } from '../engine/progress';
import ui from '../styles/ui.module.css';
import { NotFoundPage } from './NotFoundPage';
import styles from './Pages.module.css';

const badgeClass: Record<LessonState, string | undefined> = {
  planned: ui.badge,
  'not-started': undefined,
  'in-progress': ui.progress,
  completed: ui.done,
};

export function SubjectPage() {
  const { subjectId } = useParams();
  const subject = getSubject(subjectId);
  const progress = useProgress();
  useDocumentTitle(subject?.outline.title ?? 'Not found');

  if (!subject) return <NotFoundPage />;

  const stats = subjectStats(subject, progress);

  return (
    <div className={styles.page}>
      <header className={styles.subjectHeader}>
        <nav className={ui.breadcrumb} aria-label="Breadcrumb">
          <Link to="/">Home</Link>
        </nav>
        <h1 className={styles.pageTitle}>{subject.outline.title}</h1>
        <p className={ui.lead}>{subject.outline.summary}</p>
        <p className={styles.stats}>
          {stats.written} of {stats.total} lessons written · {stats.completed} completed
        </p>
      </header>

      {subject.outline.parts.map((part) => (
        <section key={part.id} className={styles.part} aria-labelledby={`part-${part.id}`}>
          <header className={styles.partHeader}>
            <span className={styles.partNum}>{part.num}</span>
            <div>
              <h2 id={`part-${part.id}`}>{part.title}</h2>
              <p>{part.summary}</p>
            </div>
          </header>
          <ol className={styles.lessonList}>
            {part.lessons.map((stub) => {
              const state = lessonState(subject, stub.id, progress);
              const content = (
                <>
                  <span className={styles.lessonNum}>{locateLesson(subject, stub.id)?.number}</span>
                  <span className={styles.lessonTitle}>{stub.title}</span>
                  {state !== 'not-started' && (
                    <span className={badgeClass[state]}>{lessonStateLabels[state]}</span>
                  )}
                </>
              );
              return (
                <li key={stub.id}>
                  {state === 'planned' ? (
                    <div className={`${styles.lessonRow} ${styles.lessonPlanned}`}>{content}</div>
                  ) : (
                    <Link to={lessonPath(subject.outline.id, stub.id)} className={styles.lessonRow}>
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
