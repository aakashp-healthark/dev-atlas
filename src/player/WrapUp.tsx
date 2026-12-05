import { useEffect } from 'react';
import { Link } from 'react-router';
import { lessonPath, stepPath, subjectPath } from '../app/paths';
import { nextWrittenLesson } from '../content/registry';
import { useArrowNavigation, useDocumentTitle } from '../engine/hooks';
import { Inline } from '../engine/markdown';
import { markCompleted, useProgress } from '../engine/progress';
import styles from './Lesson.module.css';
import { LessonHeader } from './LessonHeader';
import { LessonShell } from './LessonShell';
import { References } from './References';
import type { LessonContext } from './types';

export function WrapUp({ ctx }: { ctx: LessonContext }) {
  const { subject, lesson } = ctx;
  const sid = subject.outline.id;
  const completedAt = useProgress()[ctx.progressKey]?.completedAt;
  const lastStep = lesson.steps.length - 1;
  const following = nextWrittenLesson(subject, lesson.id);
  const prev = {
    to: stepPath(sid, lesson.id, lastStep),
    label: lesson.steps[lastStep]?.short ?? 'Last step',
  };
  const next = following
    ? { to: lessonPath(sid, following.id), label: following.title }
    : { to: subjectPath(sid), label: subject.outline.title };

  useDocumentTitle(`Wrap-up · ${lesson.title}`);
  useArrowNavigation(prev.to, undefined);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  let section = 0;
  const num = () => `${++section}.`;

  const main = (
    <>
      <LessonHeader ctx={ctx} />

      {lesson.alternatives.length > 0 && (
        <section className={styles.section} aria-labelledby="alt-title">
          <h2 id="alt-title" className={styles.sectionTitle}>
            <span className={styles.sectionNum}>{num()}</span>Alternatives compared
          </h2>
          {lesson.alternatives.map((alt) => (
            <article key={alt.name} className={styles.alternative}>
              <h3 className={styles.altName}>
                <Inline text={alt.name} />
              </h3>
              <p>
                <Inline text={alt.howItWorks} />
              </p>
              <dl className={styles.proCon}>
                <div>
                  <dt>For</dt>
                  {alt.pros.map((pro, i) => (
                    <dd key={i}>
                      <Inline text={pro} />
                    </dd>
                  ))}
                </div>
                <div>
                  <dt>Against</dt>
                  {alt.cons.map((con, i) => (
                    <dd key={i}>
                      <Inline text={con} />
                    </dd>
                  ))}
                </div>
              </dl>
              <p className={styles.useWhen}>
                <span className={styles.useWhenLabel}>Use when:</span> <Inline text={alt.useWhen} />
              </p>
            </article>
          ))}
        </section>
      )}

      <section className={styles.section} aria-labelledby="review-title">
        <h2 id="review-title" className={styles.sectionTitle}>
          <span className={styles.sectionNum}>{num()}</span>Review
        </h2>
        <p className={styles.hint}>Answer each one in your head, then open it to check.</p>
        <div className={styles.reviewCards}>
          {lesson.reviewCards.map((card) => (
            <details key={card.q} className={styles.reviewCard}>
              <summary>
                <Inline text={card.q} />
              </summary>
              <p>
                <Inline text={card.a} />
              </p>
            </details>
          ))}
        </div>
      </section>

      <References lesson={lesson} number={num()} />
    </>
  );

  const lead = (
    <div>
      <h2 className={styles.stepTitle}>Wrap-up</h2>
      <p className={styles.prose}>
        Compare the alternatives, test yourself on the review questions, and follow the references
        for the full detail.
      </p>
      <div className={styles.complete}>
        {completedAt ? (
          <p className={styles.completed}>
            Completed on{' '}
            {new Date(completedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
          </p>
        ) : (
          <button
            type="button"
            className={styles.completeButton}
            onClick={() => markCompleted(ctx.progressKey)}
          >
            Mark lesson complete
          </button>
        )}
      </div>
      {!following && (
        <p className={styles.statusNote}>
          This is the last written lesson so far.{' '}
          <Link to={subjectPath(sid)}>See the whole subject</Link>.
        </p>
      )}
    </div>
  );

  return <LessonShell ctx={ctx} place="wrap-up" main={main} lead={lead} prev={prev} next={next} />;
}
