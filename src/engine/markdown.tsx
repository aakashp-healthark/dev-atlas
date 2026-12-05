/**
 * A deliberately tiny Markdown subset for lesson text:
 *   **bold**, *emphasis*, `code`, [link](https://…), and paragraphs whose lines all
 *   start with "- " become lists.
 *
 * Output is built from React elements, never from HTML strings, so lesson text can
 * never inject markup into the page.
 */
import type { ReactNode } from 'react';

const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*)/g;
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/;

function safeHref(url: string): string | undefined {
  return /^https:\/\//.test(url) || url.startsWith('/') ? url : undefined;
}

function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(TOKEN)) {
    const token = match[0];
    const start = match.index;
    if (start > last) out.push(text.slice(last, start));
    if (token.startsWith('**')) {
      out.push(<strong key={key++}>{renderInline(token.slice(2, -2))}</strong>);
    } else if (token.startsWith('`')) {
      out.push(<code key={key++}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('[')) {
      const [, label = '', url = ''] = LINK.exec(token) ?? [];
      const href = safeHref(url);
      out.push(
        href ? (
          <a key={key++} href={href} target="_blank" rel="noreferrer">
            {label}
          </a>
        ) : (
          label
        ),
      );
    } else {
      out.push(<em key={key++}>{renderInline(token.slice(1, -1))}</em>);
    }
    last = start + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Inline({ text }: { text: string }) {
  return <>{renderInline(text)}</>;
}

export function Blocks({ paragraphs, className }: { paragraphs: string[]; className?: string }) {
  return (
    <div className={className}>
      {paragraphs.map((paragraph, i) => {
        const lines = paragraph.split('\n');
        if (lines.every((line) => line.startsWith('- '))) {
          return (
            <ul key={i}>
              {lines.map((line, j) => (
                <li key={j}>{renderInline(line.slice(2))}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{renderInline(paragraph)}</p>;
      })}
    </div>
  );
}
