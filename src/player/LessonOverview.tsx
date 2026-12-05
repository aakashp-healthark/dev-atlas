import { Suspense } from 'react';
import { Link } from 'react-router';
import { kindLabels } from '../app/kinds';
import { lessonCode } from '../app/numbering';
import { stepPath } from '../app/paths';
import { useDocumentTitle } from '../engine/hooks';
import { useProgress } from '../engine/progress';
import { Icon } from '../ui/Icon';
import { figures } from './figures';
import styles from './Lesson.module.css';
import { LessonHeader } from './LessonHeader';
import { LessonShell } from './LessonShell';
import { References } from './References';
import type { LessonContext } from './types';

const noop = () => {};

export function LessonOverview({ ctx }: { ctx: LessonContext }) {
  const { subject, lesson } = ctx;
  const sid = subject.outline.id;
  const entry = useProgress()[ctx.progressKey];
  const visited = new Set(entry?.visited ?? []);
  const code = lessonCode(subject, lesson.id) ?? '';
  useDocumentTitle(lesson.title);

  const started = visited.size > 0;
  const resume = Math.min(entry?.lastStep ?? 0, lesson.steps.length - 1);
  const first = lesson.steps[0];
  const Figure = figures[lesson.figure.model];
  const start = {
    to: stepPath(sid, lesson.id, started ? resume : 0),
    label: started ? `Continue at step ${resume + 1}` : 'Start',
  };

  const main = (
    <>
      <LessonHeader ctx={ctx} />
      {first?.figure && (
        <Suspense fallback={<p className={styles.loading}>Loading the figure…</p>}>
          <Figure
            input={first.figure.state}
            controls={[]}
            onChange={noop}
            caption={{ number: '1', text: first.figure.caption }}
          />
        </Suspense>
      )}

      <section className={styles.section} aria-labelledby="contents-title">
        <h2 id="contents-title" className={styles.sectionTitle}>
          <span className={styles.sectionNum}>1.</span>Contents
        </h2>
        <ol className={styles.toc}>
          {lesson.steps.map((step, i) => (
            <li key={i}>
              <Link to={stepPath(sid, lesson.id, i)} className={styles.tocRow}>
                <span className={styles.tocMark} data-seen={visited.has(i) || undefined}>
                  <Icon name={visited.has(i) ? 'done' : 'open'} size={12} />
                </span>
                <span className={styles.tocNum}>
                  {code}.{i + 1}
                </span>
                <span className={styles.tocTitle}>{step.title}</span>
                <span className={styles.leader} aria-hidden="true" />
                <span className={styles.tocKind}>{kindLabels[step.kind]}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <References lesson={lesson} number="2." />
    </>
  );

  const lead = (
    <div>
      <h2 className={styles.stepTitle}>What you will learn</h2>
      <ul className={styles.goals}>
        {lesson.goals.map((goal) => (
          <li key={goal.text} data-seen={visited.has(goal.step) || undefined}>
            <Icon
              name={visited.has(goal.step) ? 'done' : 'open'}
              size={12}
              className={styles.goalMark}
            />
            <Link to={stepPath(sid, lesson.id, goal.step)}>{goal.text}</Link>
          </li>
        ))}
      </ul>
      <p className={styles.statusNote}>
        {lesson.status === 'draft'
          ? 'Draft: written from the sources listed under References, not yet reviewed against them.'
          : 'Reviewed against the sources listed under References.'}
      </p>
      {started && resume > 0 && (
        <p className={styles.restart}>
          <Link to={stepPath(sid, lesson.id, 0)}>Start again from step 1</Link>
        </p>
      )}
    </div>
  );

  return <LessonShell ctx={ctx} place="overview" main={main} lead={lead} next={start} />;
}
