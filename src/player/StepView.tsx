import { Suspense, useEffect, useId, useState } from 'react';
import { lessonCode } from '../app/numbering';
import { lessonPath, stepPath, wrapUpPath } from '../app/paths';
import { figureModels, type Step } from '../content/schema';
import { useArrowNavigation, useDocumentTitle } from '../engine/hooks';
import { Blocks, Inline } from '../engine/markdown';
import { markVisited } from '../engine/progress';
import { VisualStage } from '../widgets/VisualStage';
import { figureOwner, figures } from './figures';
import { Icon } from '../ui/Icon';
import styles from './Lesson.module.css';
import { LessonHeader } from './LessonHeader';
import { LessonShell } from './LessonShell';
import { PredictCard } from './PredictCard';
import type { LessonContext } from './types';

const calloutLabels = { warn: 'Watch out', tip: 'Tip', insight: 'Note' } as const;

/** What the figure is running: the step's own state, one of its presets, or the reader's settings. */
interface Choice {
  owner: number;
  preset: number | null;
  custom: Record<string, unknown> | null;
}

export function StepView({ ctx, index, step }: { ctx: LessonContext; index: number; step: Step }) {
  const { subject, lesson } = ctx;
  const sid = subject.outline.id;
  const isLast = index === lesson.steps.length - 1;
  const prevStep = lesson.steps[index - 1];
  const nextStep = lesson.steps[index + 1];
  const prev = {
    to: index > 0 ? stepPath(sid, lesson.id, index - 1) : lessonPath(sid, lesson.id),
    label: prevStep ? prevStep.short : 'Overview',
  };
  const next = {
    to: isLast ? wrapUpPath(sid, lesson.id) : stepPath(sid, lesson.id, index + 1),
    label: nextStep ? nextStep.short : 'Wrap-up',
  };
  const code = lessonCode(subject, lesson.id) ?? '';
  const deeperId = useId();

  useDocumentTitle(`${step.title} · ${lesson.title}`);
  useArrowNavigation(prev.to, next.to);

  useEffect(() => {
    markVisited(ctx.progressKey, index);
  }, [ctx.progressKey, index]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index]);

  // The figure keeps running across steps that do not change it.
  const { owner, figure } = figureOwner(lesson, index);
  const [choice, setChoice] = useState<Choice>({ owner, preset: null, custom: null });
  if (choice.owner !== owner) setChoice({ owner, preset: null, custom: null });
  const [deeper, setDeeper] = useState<{ index: number; open: boolean }>({ index, open: false });
  const deeperOpen = deeper.index === index && deeper.open;

  const preset = choice.preset !== null ? figure.presets[choice.preset] : undefined;
  const input = choice.custom ?? preset?.state ?? figure.state;
  const Figure = figures[lesson.figure.model];
  // A preset may name the step's own state; it then stands for "as described".
  const model = figureModels[lesson.figure.model].scenario;
  const base = JSON.stringify(model.parse(figure.state));
  const basePreset = figure.presets.findIndex((p) => JSON.stringify(model.parse(p.state)) === base);
  const onBase = choice.custom === null && (choice.preset === null || choice.preset === basePreset);

  const sources = step.sources
    .map((id) => {
      const n = lesson.sources.findIndex((s) => s.id === id);
      const source = lesson.sources[n];
      return source ? { ...source, n: n + 1 } : undefined;
    })
    .filter((s) => s !== undefined);

  const main = (
    <>
      <LessonHeader ctx={ctx} />
      {/* On a phone the step's words come after the figure; this keeps its name above it. */}
      <p className={styles.phoneStep} aria-hidden="true">
        <span className={styles.stepNum}>
          {code}.{index + 1}
        </span>
        {step.title}
      </p>
      <Suspense fallback={<p className={styles.loading}>Loading the figure…</p>}>
        <Figure
          input={input}
          controls={figure.controls}
          onChange={(custom) => setChoice({ owner, preset: choice.preset, custom })}
          caption={{ number: String(owner + 1), text: figure.caption }}
        />
      </Suspense>

      {step.deeper && deeperOpen && (
        <section id={deeperId} className={styles.deeper} aria-labelledby={`${deeperId}-h`}>
          <h3 id={`${deeperId}-h`} className={styles.deeperTitle}>
            <span className={styles.sectionNum}>
              {code}.{index + 1}.1
            </span>
            In depth: {step.short}
          </h3>
          {step.deeper.body.length > 0 && (
            <Blocks paragraphs={step.deeper.body} className={styles.prose} />
          )}
          {step.deeper.visuals.map((visual, i) => (
            <div key={i} className={styles.deeperVisual}>
              <VisualStage visual={visual} lesson={lesson} />
            </div>
          ))}
        </section>
      )}
    </>
  );

  const lead = (
    <article aria-labelledby="step-title">
      <h2 id="step-title" className={styles.stepTitle}>
        <span className={styles.stepNum}>
          {code}.{index + 1}
        </span>
        {step.title}
      </h2>
      <Blocks paragraphs={step.body} className={styles.prose} />
      {step.callout && (
        <aside className={styles.note} data-kind={step.callout.kind}>
          <span className={styles.noteLabel}>{calloutLabels[step.callout.kind]}:</span>{' '}
          <Inline text={step.callout.text} />
        </aside>
      )}
    </article>
  );

  const showPresets = owner === index && figure.presets.length > 0;
  const extras = (
    <>
      {step.predict && <PredictCard key={`${lesson.id}:${index}`} predict={step.predict} />}

      {(showPresets || choice.custom) && (
        <section className={styles.presets} aria-labelledby="presets-title">
          <h3 id="presets-title" className={styles.blockTitle}>
            Compare
          </h3>
          <ul>
            {(basePreset < 0 || !showPresets) && (
              <li>
                <button
                  type="button"
                  className={styles.preset}
                  aria-pressed={onBase}
                  onClick={() => setChoice({ owner, preset: null, custom: null })}
                >
                  <Icon name={onBase ? 'here' : 'open'} size={12} className={styles.presetMark} />
                  <span className={styles.presetLabel}>As described</span>
                </button>
              </li>
            )}
            {showPresets &&
              figure.presets.map((p, i) => {
                const pressed = i === basePreset ? onBase : choice.preset === i && !choice.custom;
                return (
                  <li key={p.label}>
                    <button
                      type="button"
                      className={styles.preset}
                      aria-pressed={pressed}
                      onClick={() =>
                        setChoice({ owner, preset: i === basePreset ? null : i, custom: null })
                      }
                    >
                      <Icon
                        name={pressed ? 'here' : 'open'}
                        size={12}
                        className={styles.presetMark}
                      />
                      <span className={styles.presetText}>
                        <span className={styles.presetLabel}>{p.label}</span>
                        {p.note && pressed && <span className={styles.presetNote}>{p.note}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            {choice.custom && (
              <li>
                <span className={styles.preset} aria-current="true">
                  <Icon name="here" size={12} className={styles.presetMark} />
                  <span className={styles.presetLabel}>Your settings</span>
                </span>
              </li>
            )}
          </ul>
        </section>
      )}

      {step.deeper && (
        <button
          type="button"
          className={styles.deeperToggle}
          aria-expanded={deeperOpen}
          aria-controls={deeperId}
          onClick={() => {
            const open = !deeperOpen;
            setDeeper({ index, open });
            if (open) {
              requestAnimationFrame(() =>
                document.getElementById(deeperId)?.scrollIntoView({ block: 'start' }),
              );
            }
          }}
        >
          {deeperOpen ? 'Hide the detail' : 'Go deeper'}
        </button>
      )}

      {sources.length > 0 && (
        <p className={styles.sources}>
          <span className={styles.sourcesLabel}>Sources:</span>{' '}
          {sources.map((source, i) => (
            <span key={source.id}>
              {i > 0 && ', '}[{source.n}]{' '}
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.title}
              </a>
            </span>
          ))}
        </p>
      )}
    </>
  );

  return (
    <LessonShell
      ctx={ctx}
      place={index}
      main={main}
      lead={lead}
      extras={extras}
      prev={prev}
      next={next}
    />
  );
}
