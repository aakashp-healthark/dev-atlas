import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Blocks, Inline } from '../../src/engine/markdown';

describe('Inline', () => {
  it('renders bold, emphasis and code', () => {
    const { container } = render(<Inline text="A **bold** and *soft* `code()` mix" />);
    expect(container.querySelector('strong')?.textContent).toBe('bold');
    expect(container.querySelector('em')?.textContent).toBe('soft');
    expect(container.querySelector('code')?.textContent).toBe('code()');
  });

  it('keeps markup characters inside code literal', () => {
    const { container } = render(<Inline text="Use `Access-Control-Allow-Origin: *` here" />);
    expect(container.querySelector('code')?.textContent).toBe('Access-Control-Allow-Origin: *');
  });

  it('renders https links and drops unsafe ones', () => {
    render(<Inline text="[safe](https://example.com) and [bad](javascript:alert(1))" />);
    expect(screen.getByRole('link', { name: 'safe' })).toHaveProperty(
      'href',
      'https://example.com/',
    );
    expect(screen.queryByRole('link', { name: 'bad' })).toBeNull();
    expect(screen.getByText(/bad/)).toBeDefined();
  });

  it('never turns lesson text into HTML', () => {
    const { container } = render(
      <Inline text={'<img src=x onerror="alert(1)"> <script>alert(1)</script>'} />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>');
  });
});

describe('Blocks', () => {
  it('turns "- " paragraphs into lists and others into paragraphs', () => {
    const { container } = render(<Blocks paragraphs={['Intro text.', '- one\n- two']} />);
    expect(container.querySelectorAll('p')).toHaveLength(1);
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });
});
