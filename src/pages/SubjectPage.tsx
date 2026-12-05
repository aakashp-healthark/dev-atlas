import { Link, useParams } from 'react-router';
import { lessonState, lessonStateLabels, subjectStats } from '../app/lessonState';
import { lessonCode, partInk, partNumber } from '../app/numbering';
import { lessonPath } from '../app/paths';
import { getSubject } from '../content/registry';
import { useDocumentTitle } from '../engine/hooks';
import { useProgress } from '../engine/progress';
import { NotFoundPage } from './NotFoundPage';
import styles from './Pages.module.css';

export function SubjectPage() {
  const { subjectId } = useParams();
  const subject = getSubject(subjectId);
  const progress = useProgress();
  useDocumentTitle(subject?.outline.title ?? 'Not found');

  if (!subject) return <NotFoundPage />;
  const stats = subjectStats(subject, progress);

  return (
    <div className={styles.page}>
      <div className={styles.docHead}>
        <div>
          Dev Atlas
          <br />
          {subject.outline.parts.length} parts · {stats.total} lessons
        </div>
        <div>
          {stats.written} written · {stats.completed} completed
          <br />
          Status: in progress
        </div>
      </div>

      <h1 className={styles.title}>{subject.outline.title}</h1>
      <p className={styles.subtitle}>{subject.outline.summary}</p>

      {subject.outline.parts.map((part) => (
        <section
          key={part.id}
          className={styles.section}
          style={partInk(part)}
          aria-labelledby={`part-${part.id}`}
        >
          <h2 id={`part-${part.id}`} className={styles.sectionTitle}>
            <span className={styles.sectionNum}>{partNumber(part)}.</span>
            {part.title}
          </h2>
          <p className={styles.sectionNote}>{part.summary}</p>
          <ol className={styles.list}>
            {part.lessons.map((stub) => {
              const state = lessonState(subject, stub.id, progress);
              const inner = (
                <>
                  <span className={styles.rowNum}>{lessonCode(subject, stub.id)}</span>
                  <span className={styles.rowTitle}>{stub.title}</span>
                  <span className={styles.leader} aria-hidden="true" />
                  <span className={styles.rowMeta} data-state={state}>
                    {lessonStateLabels[state]}
                  </span>
                </>
              );
              return (
                <li key={stub.id}>
                  {state === 'planned' ? (
                    <div className={styles.row} data-planned>
                      {inner}
                    </div>
                  ) : (
                    <Link to={lessonPath(subject.outline.id, stub.id)} className={styles.row}>
                      {inner}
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
