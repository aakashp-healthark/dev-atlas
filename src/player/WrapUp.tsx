import { useEffect } from 'react';
import { Link } from 'react-router';
import { lessonPath, stepPath, subjectPath } from '../app/paths';
import { nextWrittenLesson } from '../content/registry';
import { useArrowNavigation, useDocumentTitle } from '../engine/hooks';
import { Inline } from '../engine/markdown';
import { markCompleted, useProgress } from '../engine/progress';
import ui from '../styles/ui.module.css';
import { LessonFrame } from './LessonFrame';
import styles from './Player.module.css';
import type { LessonContext } from './types';

export function WrapUp({ ctx }: { ctx: LessonContext }) {
  const { subject, lesson } = ctx;
  const sid = subject.outline.id;
  const completedAt = useProgress()[ctx.progressKey]?.completedAt;
  const lastStep = stepPath(sid, lesson.id, lesson.steps.length - 1);
  const next = nextWrittenLesson(subject, lesson.id);

  useDocumentTitle(`Wrap-up · ${lesson.title}`);
  useArrowNavigation(lastStep, undefined);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <LessonFrame ctx={ctx} current="wrap-up">
      <div className={styles.wrapUp}>
        <h2 className={styles.stepTitle}>Wrap-up</h2>

        {lesson.alternatives.length > 0 && (
          <section className={styles.overviewSection} aria-labelledby="alt-heading">
            <h3 id="alt-heading">Alternatives compared</h3>
            <div className={styles.altGrid}>
              {lesson.alternatives.map((alt) => (
                <article key={alt.name} className={styles.altCard}>
                  <h4>
                    <Inline text={alt.name} />
                  </h4>
                  <p>
                    <Inline text={alt.howItWorks} />
                  </p>
                  <div className={styles.proCon}>
                    <div>
                      <p className={styles.label}>Pros</p>
                      <ul data-tone="good">
                        {alt.pros.map((pro, i) => (
                          <li key={i}>
                            <Inline text={pro} />
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className={styles.label}>Cons</p>
                      <ul data-tone="bad">
                        {alt.cons.map((con, i) => (
                          <li key={i}>
                            <Inline text={con} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className={styles.useWhen}>
                    <strong>Use when:</strong> <Inline text={alt.useWhen} />
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className={styles.overviewSection} aria-labelledby="review-heading">
          <h3 id="review-heading">Review cards</h3>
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

        <section className={styles.overviewSection} aria-labelledby="sources-heading">
          <h3 id="sources-heading">Sources</h3>
          <ul className={styles.sourceList}>
            {lesson.sources.map((source) => (
              <li key={source.id}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.complete} aria-label="Finish the lesson">
          {completedAt ? (
            <p>
              <span className={ui.done}>Completed</span> on{' '}
              {new Date(completedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            </p>
          ) : (
            <button
              type="button"
              className={ui.primary}
              onClick={() => markCompleted(ctx.progressKey)}
            >
              Mark lesson complete
            </button>
          )}
          {next ? (
            <Link to={lessonPath(sid, next.id)} className={ui.button}>
              Next lesson: {next.title} →
            </Link>
          ) : (
            <Link to={subjectPath(sid)} className={ui.button}>
              Back to {subject.outline.title}
            </Link>
          )}
        </section>

        <nav className={styles.stepNav} aria-label="Step navigation">
          <Link to={lastStep} className={ui.button}>
            ← Last step
          </Link>
        </nav>
      </div>
    </LessonFrame>
  );
}
