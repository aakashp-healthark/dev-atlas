import { useEffect, useState, type CSSProperties } from 'react';
import type { CodeData } from '../content/schema';
import { highlight, type Token } from '../engine/highlight';
import { Inline } from '../engine/markdown';
import styles from './Widgets.module.css';

/**
 * Tokens for the code once Shiki has loaded. Until then, and if loading fails,
 * the block shows plain text with the same layout, so nothing shifts.
 */
function useTokens(code: string, language: CodeData['language']): Token[][] | null {
  const key = `${language}\n${code}`;
  const [result, setResult] = useState<{ key: string; tokens: Token[][] } | null>(null);

  useEffect(() => {
    let live = true;
    highlight(code, language)
      .then((tokens) => {
        if (live && tokens) setResult({ key, tokens });
      })
      .catch(() => {
        // Highlighting is an enhancement; plain text is a fine fallback.
      });
    return () => {
      live = false;
    };
  }, [code, language, key]);

  return result?.key === key ? result.tokens : null;
}

/** Code listing with syntax colours, line numbers and highlighted lines. */
export function CodeBlock({ data }: { data: CodeData }) {
  const highlighted = new Set(data.highlight);
  const lines = data.code.split('\n');
  const tokens = useTokens(data.code, data.language);
  const tokenLines = tokens?.length === lines.length ? tokens : null;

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
              {tokenLines?.[i]
                ? tokenLines[i].map((token, j) => (
                    <span key={j} className={styles.token} style={token.style as CSSProperties}>
                      {token.content}
                    </span>
                  ))
                : line || ' '}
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
