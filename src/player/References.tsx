import type { Lesson } from '../content/schema';
import styles from './Lesson.module.css';

/** The lesson's sources, numbered as the steps cite them. */
export function References({ lesson, number }: { lesson: Lesson; number: string }) {
  return (
    <section className={styles.section} aria-labelledby="references-title">
      <h2 id="references-title" className={styles.sectionTitle}>
        <span className={styles.sectionNum}>{number}</span>References
      </h2>
      <ol className={styles.references}>
        {lesson.sources.map((source, i) => (
          <li key={source.id}>
            <span className={styles.refNum}>[{i + 1}]</span>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.title}
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
