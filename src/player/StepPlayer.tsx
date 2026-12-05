import { useEffect } from 'react';
import { Link } from 'react-router';
import { kindLabels, kindStyle } from '../app/kinds';
import { lessonPath, stepPath, wrapUpPath } from '../app/paths';
import type { Lesson, Step } from '../content/schema';
import { useArrowNavigation, useDocumentTitle } from '../engine/hooks';
import { Blocks, Inline } from '../engine/markdown';
import { markVisited } from '../engine/progress';
import ui from '../styles/ui.module.css';
import { VisualStage } from '../widgets/VisualStage';
import { LessonFrame } from './LessonFrame';
import styles from './Player.module.css';
import { PredictCard } from './PredictCard';
import type { LessonContext } from './types';

/** Interactive widgets that need the full page width. */
const wideWidgets = new Set(['playground', 'simulator']);

const calloutLabels = { warn: 'Watch out', tip: 'Tip', insight: 'Insight' } as const;
const changeSymbols = { '+': '+', '-': '−', '~': '~' } as const;

export function StepPlayer({
  ctx,
  index,
  step,
}: {
  ctx: LessonContext;
  index: number;
  step: Step;
}) {
  const { subject, lesson } = ctx;
  const sid = subject.outline.id;
  const isLast = index === lesson.steps.length - 1;
  const prev = index > 0 ? stepPath(sid, lesson.id, index - 1) : lessonPath(sid, lesson.id);
  const next = isLast ? wrapUpPath(sid, lesson.id) : stepPath(sid, lesson.id, index + 1);

  useDocumentTitle(`${step.title} · ${lesson.title}`);
  useArrowNavigation(prev, next);

  useEffect(() => {
    markVisited(ctx.progressKey, index);
  }, [ctx.progressKey, index]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index]);

  const sources = step.sources
    .map((id) => lesson.sources.find((s) => s.id === id))
    .filter((s) => s !== undefined);

  return (
    <LessonFrame ctx={ctx} current={index}>
      <div className={styles.stage} data-wide={wideWidgets.has(step.visual.widget) || undefined}>
        <article className={styles.text} style={kindStyle(step.kind)} aria-labelledby="step-title">
          <div className={styles.stepMeta}>
            <span className={styles.kindTag}>{kindLabels[step.kind]}</span>
            <span>
              Step {index + 1} of {lesson.steps.length}
            </span>
          </div>
          <h2 id="step-title" className={styles.stepTitle}>
            {step.title}
          </h2>

          <Blocks paragraphs={step.body} className={styles.prose} />

          {step.callout && (
            <aside className={styles.callout} data-kind={step.callout.kind}>
              <span className={styles.calloutLabel}>{calloutLabels[step.callout.kind]}</span>
              <p>
                <Inline text={step.callout.text} />
              </p>
            </aside>
          )}

          {step.changes.length > 0 && (
            <section className={styles.changes} aria-labelledby="changes-heading">
              <h3 id="changes-heading" className={styles.label}>
                What changed
              </h3>
              <ul>
                {step.changes.map((change) => {
                  const op = change[0] as keyof typeof changeSymbols;
                  return (
                    <li key={change} data-op={op}>
                      <span className={styles.op} aria-hidden="true">
                        {changeSymbols[op]}
                      </span>
                      <span>{change.slice(2)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {step.predict && <PredictCard key={`${lesson.id}:${index}`} predict={step.predict} />}

          {sources.length > 0 && (
            <p className={styles.sources}>
              <span className={styles.label}>Sources</span>{' '}
              {sources.map((source, i) => (
                <span key={source.id}>
                  {i > 0 && ' · '}
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a>
                </span>
              ))}
            </p>
          )}
        </article>

        <section className={styles.visual} aria-label="Diagram for this step">
          {/* Keyed by step, so animations restart and widget state resets on every step. */}
          <VisualStage key={index} visual={step.visual} lesson={lesson} />
          <MetricsBar lesson={lesson} step={step} previous={lesson.steps[index - 1]} />
        </section>

        {/* After the diagram in source order, so narrow screens show the diagram before Next. */}
        <nav className={`${styles.stepNav} ${styles.stageNav}`} aria-label="Step navigation">
          <Link to={prev} className={ui.button}>
            ← {index === 0 ? 'Overview' : 'Previous'}
          </Link>
          <span className={styles.keyHint}>
            <kbd>←</kbd> <kbd>→</kbd> to move
          </span>
          <Link to={next} className={ui.primary}>
            {isLast ? 'Wrap-up' : 'Next'} →
          </Link>
        </nav>
      </div>
    </LessonFrame>
  );
}

function MetricsBar({
  lesson,
  step,
  previous,
}: {
  lesson: Lesson;
  step: Step;
  previous: Step | undefined;
}) {
  const shown = lesson.metrics.filter((m) => m.key in step.metrics);
  if (shown.length === 0) return null;

  return (
    <dl className={styles.metrics}>
      {shown.map((metric) => {
        const value = step.metrics[metric.key];
        const before = previous?.metrics[metric.key];
        const changed = before !== undefined && before !== value;
        return (
          <div key={metric.key} className={styles.metric} data-changed={changed || undefined}>
            <dt>{metric.label}</dt>
            <dd>
              {value ?? '—'}
              {changed && <span className={styles.changedHint}> (changed)</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
