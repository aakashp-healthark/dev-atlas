import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CodeDataSchema } from '../../src/content/schema';
import { highlight } from '../../src/engine/highlight';
import { CodeBlock } from '../../src/widgets/CodeBlock';

const code = "const origin = req.headers.get('Origin');\nif (allowed) {\n  return ok;\n}";

describe('highlight', () => {
  it('returns one token list per line, with light and dark colours', async () => {
    const tokens = await highlight(code, 'ts');
    expect(tokens).toHaveLength(4);
    const first = tokens?.[0]?.[0];
    expect(first?.content).toBe('const');
    expect(first?.style).toMatchObject({
      '--shiki-light': expect.any(String),
      '--shiki-dark': expect.any(String),
    });
  });

  it('leaves plain text alone', async () => {
    expect(await highlight('hello', 'text')).toBeNull();
  });
});

describe('CodeBlock', () => {
  it('keeps the code text and highlighted lines once colours load', async () => {
    const data = CodeDataSchema.parse({ language: 'ts', code, highlight: [2] });
    const { container } = render(<CodeBlock data={data} />);
    const lines = () =>
      [...container.querySelectorAll('code > span')].map((line) =>
        (line.textContent ?? '').replace(/^\d+/, ''),
      );

    expect(lines()).toEqual(code.split('\n'));
    await waitFor(() => expect(container.querySelector('[style*="--shiki-light"]')).not.toBeNull());
    expect(lines()).toEqual(code.split('\n'));
    expect(container.querySelectorAll('[data-highlight]')).toHaveLength(1);
  });
});
