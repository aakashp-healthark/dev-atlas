import type { CodeData } from '../content/schema';
import { Inline } from '../engine/markdown';
import styles from './Widgets.module.css';

/** Plain code listing with line numbers and highlighted lines. Syntax colours come in M3. */
export function CodeBlock({ data }: { data: CodeData }) {
  const highlighted = new Set(data.highlight);
  const lines = data.code.split('\n');

  return (
    <figure className={styles.code}>
      <pre className={styles.codePre} data-language={data.language}>
        <code>
          {lines.map((line, i) => (
            <span
              key={i}
              className={styles.codeLine}
              data-highlight={highlighted.has(i + 1) || undefined}
            >
              <span className={styles.lineNum} aria-hidden="true">
                {i + 1}
              </span>
              {line || ' '}
            </span>
          ))}
        </code>
      </pre>
      {data.caption && (
        <figcaption className={styles.caption}>
          <Inline text={data.caption} />
        </figcaption>
      )}
    </figure>
  );
}
