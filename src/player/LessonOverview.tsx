import { Link } from 'react-router';
import { lessonPath, stepPath, subjectPath } from '../app/paths';
import { isWritten, locateLesson } from '../content/registry';
import { useDocumentTitle } from '../engine/hooks';
import { useProgress } from '../engine/progress';
import ui from '../styles/ui.module.css';
import styles from './Player.module.css';
import type { LessonContext } from './types';

const levelLabels = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
} as const;

export function LessonOverview({ ctx }: { ctx: LessonContext }) {
  const { subject, location, lesson } = ctx;
  const sid = subject.outline.id;
  const entry = useProgress()[ctx.progressKey];
  useDocumentTitle(lesson.title);

  const started = entry !== undefined && entry.visited.length > 0;
  const resume = Math.min(entry?.lastStep ?? 0, lesson.steps.length - 1);

  return (
    <div className={styles.overview}>
      <nav className={ui.breadcrumb} aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to={subjectPath(sid)}>{subject.outline.title}</Link>
      </nav>

      <header className={styles.overviewHeader}>
        <p className={ui.eyebrow}>
          Lesson {location.number} · {location.part.title}
        </p>
        <h1 className={styles.overviewTitle}>{lesson.title}</h1>
        <p className={ui.lead}>{lesson.summary}</p>
        <ul className={styles.metaList} aria-label="About this lesson">
          <li className={ui.badge}>{levelLabels[lesson.level]}</li>
          <li className={ui.badge}>{lesson.minutes} min</li>
          <li className={ui.badge}>{lesson.steps.length} steps</li>
          {lesson.status === 'draft' && (
            <li className={ui.draft} title="Drafted, not yet checked against its sources">
              Draft
            </li>
          )}
          {entry?.completedAt && <li className={ui.done}>Completed</li>}
        </ul>
      </header>

      <div className={styles.actions}>
        <Link to={stepPath(sid, lesson.id, started ? resume : 0)} className={ui.primary}>
          {started ? `Continue at step ${resume + 1}` : 'Start lesson'} →
        </Link>
        {started && resume > 0 && (
          <Link to={stepPath(sid, lesson.id, 0)} className={ui.button}>
            Start from step 1
          </Link>
        )}
      </div>

      <section className={styles.overviewSection} aria-labelledby="goals-heading">
        <h2 id="goals-heading">What you will learn</h2>
        <ol className={styles.goals}>
          {lesson.goals.map((goal) => (
            <li key={goal.text}>
              <Link to={stepPath(sid, lesson.id, goal.step)}>{goal.text}</Link>
              <span className={styles.goalStep}>step {goal.step + 1}</span>
            </li>
          ))}
        </ol>
      </section>

      {lesson.prerequisites.length > 0 && (
        <section className={styles.overviewSection} aria-labelledby="prereq-heading">
          <h2 id="prereq-heading">Helps to know first</h2>
          <ul className={styles.prereqs}>
            {lesson.prerequisites.map((id) => {
              const found = locateLesson(subject, id);
              const title = found?.stub.title ?? id;
              return (
                <li key={id}>
                  {isWritten(subject, id) ? (
                    <Link to={lessonPath(sid, id)}>{title}</Link>
                  ) : (
                    <span>
                      {title} <span className={styles.planned}>(planned)</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
