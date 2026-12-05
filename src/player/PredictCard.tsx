import { useId, useState } from 'react';
import type { Step } from '../content/schema';
import { Inline } from '../engine/markdown';
import styles from './Player.module.css';

type Predict = NonNullable<Step['predict']>;

/** Ask before revealing. Remounted per step (via `key`) so each step starts unanswered. */
export function PredictCard({ predict }: { predict: Predict }) {
  const [choice, setChoice] = useState<number | null>(null);
  const headingId = useId();
  const answered = choice !== null;
  const correct = choice === predict.answer;

  function optionState(i: number): string | undefined {
    if (!answered) return undefined;
    if (i === predict.answer) return 'correct';
    return i === choice ? 'wrong' : 'idle';
  }

  return (
    <section className={styles.predict} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.label}>
        Predict
      </h3>
      <p className={styles.predictQuestion}>
        <Inline text={predict.question} />
      </p>
      <div className={styles.options} role="group" aria-label="Possible answers">
        {predict.options.map((option, i) => (
          <button
            key={i}
            type="button"
            className={styles.option}
            data-state={optionState(i)}
            aria-pressed={choice === i}
            disabled={answered}
            onClick={() => setChoice(i)}
          >
            <Inline text={option} />
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {answered && (
          <p className={styles.explain} data-correct={correct}>
            <strong>{correct ? 'Correct.' : 'Not quite.'}</strong> <Inline text={predict.explain} />
          </p>
        )}
      </div>
    </section>
  );
}
