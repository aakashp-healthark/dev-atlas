import { useId, useState } from 'react';
import type { Step } from '../content/schema';
import { Inline } from '../engine/markdown';
import { Icon } from '../ui/Icon';
import styles from './Lesson.module.css';

type Predict = NonNullable<Step['predict']>;

const letters = 'abcde';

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
      <h3 id={headingId} className={styles.blockTitle}>
        Predict
      </h3>
      <p className={styles.predictQuestion}>
        <Inline text={predict.question} />
      </p>
      <ol className={styles.options} aria-label="Possible answers">
        {predict.options.map((option, i) => (
          <li key={i}>
            <button
              type="button"
              className={styles.option}
              data-state={optionState(i)}
              aria-pressed={choice === i}
              disabled={answered}
              onClick={() => setChoice(i)}
            >
              <span className={styles.optionLetter}>{letters[i]})</span>
              <span>
                <Inline text={option} />
              </span>
              {answered && i === predict.answer && (
                <Icon name="check" size={14} className={styles.optionMark} />
              )}
              {answered && i === choice && !correct && (
                <Icon name="cross" size={14} className={styles.optionMark} />
              )}
            </button>
          </li>
        ))}
      </ol>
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
