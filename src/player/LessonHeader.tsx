import { Link } from 'react-router';
import { lessonCode } from '../app/numbering';
import { lessonPath } from '../app/paths';
import { isWritten, locateLesson } from '../content/registry';
import styles from './Lesson.module.css';
import type { LessonContext } from './types';

/** The document header: category and prerequisites, number and status, then the title. */
export function LessonHeader({ ctx }: { ctx: LessonContext }) {
  const { subject, location, lesson } = ctx;
  const sid = subject.outline.id;
  const code = lessonCode(subject, lesson.id);

  return (
    <header className={styles.header}>
      <div className={styles.docHead}>
        <dl>
          <div>
            <dt>Category:</dt>
            <dd>{location.part.title}</dd>
          </div>
          <div>
            <dt>Prerequisites:</dt>
            <dd>
              {lesson.prerequisites.length === 0
                ? 'none'
                : lesson.prerequisites.map((id, i) => {
                    const found = locateLesson(subject, id);
                    const label = lessonCode(subject, id) ?? id;
                    return (
                      <span key={id}>
                        {i > 0 && ', '}
                        {found && isWritten(subject, id) ? (
                          <Link to={lessonPath(sid, id)} title={found.stub.title}>
                            {label}
                          </Link>
                        ) : (
                          <abbr title={found ? `${found.stub.title} (planned)` : undefined}>
                            {label}
                          </abbr>
                        )}
                      </span>
                    );
                  })}
            </dd>
          </div>
        </dl>
        <dl className={styles.docHeadRight}>
          <div>
            <dt>Lesson</dt>
            <dd>{code}</dd>
          </div>
          <div>
            <dd>
              {lesson.steps.length} steps · {lesson.minutes} min
            </dd>
          </div>
          <div>
            <dt>Status:</dt>
            <dd
              title={lesson.status === 'draft' ? 'Not yet checked against its sources' : undefined}
            >
              {lesson.status === 'draft' ? 'Draft' : 'Reviewed'}
            </dd>
          </div>
        </dl>
      </div>
      <h1 className={styles.title}>{lesson.title}</h1>
      <p className={styles.subtitle}>{lesson.summary}</p>
    </header>
  );
}
