import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CorsFigure from '../../src/widgets/CorsFigure';
import RateLimitFigure from '../../src/widgets/RateLimitFigure';

const caption = { number: '3', text: 'A test figure.' };

function readout(label: string): string {
  const counts = screen.getAllByRole('definition');
  const term = screen.getByText(label, { selector: 'dt' });
  const value = counts.find((dd) => dd.previousElementSibling === term);
  return value?.textContent ?? '';
}

function seekToEnd() {
  const scrub = screen.getByRole('slider', { name: 'Simulated time' });
  fireEvent.change(scrub, { target: { value: scrub.getAttribute('max') } });
}

describe('RateLimitFigure', () => {
  it('starts at zero and counts the whole run at the end', () => {
    render(
      <RateLimitFigure
        input={{ algorithm: 'fixed-window', limit: 10, windowSeconds: 10, rate: 2 }}
        controls={[]}
        onChange={() => {}}
        caption={caption}
      />,
    );
    expect(screen.getByText('Figure 3:')).toBeDefined();
    expect(readout('Sent')).toBe('0');
    seekToEnd();
    expect(readout('Sent')).toBe('60');
    expect(readout('Allowed')).toBe('30');
    expect(readout('Rejected')).toBe('30');
    expect(screen.getByText(/429 Too Many Requests/, { selector: 'span' })).toBeDefined();
  });

  it('flags a peak over the limit when local counters multiply it', () => {
    render(
      <RateLimitFigure
        input={{ algorithm: 'fixed-window', rate: 4, instances: 3, store: 'local' }}
        controls={[]}
        onChange={() => {}}
        caption={caption}
      />,
    );
    seekToEnd();
    expect(screen.getByText('over the limit')).toBeDefined();
  });

  it('offers only the controls the step allows, and reports a full scenario', () => {
    const onChange = vi.fn();
    render(
      <RateLimitFigure
        input={{ algorithm: 'fixed-window' }}
        controls={['algorithm']}
        onChange={onChange}
        caption={caption}
      />,
    );
    const settings = screen.getByRole('group', { name: 'Try it' });
    expect(within(settings).getAllByRole('combobox')).toHaveLength(1);
    fireEvent.change(within(settings).getByRole('combobox', { name: 'Algorithm' }), {
      target: { value: 'token-bucket' },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ algorithm: 'token-bucket', limit: 10, windowSeconds: 10 }),
    );
  });

  it('pauses and resumes with Space, and replays with R', async () => {
    render(<RateLimitFigure input={{}} controls={[]} onChange={() => {}} caption={caption} />);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeDefined();
    await act(async () => {
      fireEvent.keyDown(window, { key: ' ' });
    });
    expect(screen.getByRole('button', { name: 'Play' })).toBeDefined();
    seekToEnd();
    expect(screen.getByRole('button', { name: 'Replay' })).toBeDefined();
    await act(async () => {
      fireEvent.keyDown(window, { key: 'r' });
    });
    expect(readout('Sent')).toBe('0');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeDefined();
  });
});

describe('CorsFigure', () => {
  it('holds the outcome back until the sequence has played', () => {
    render(<CorsFigure input={{}} controls={[]} onChange={() => {}} caption={caption} />);
    expect(readout('Page can read it')).toBe('…');
    seekToEnd();
    expect(readout('Cross-origin')).toBe('yes');
    expect(readout('Reached the server')).toBe('yes');
    expect(readout('Page can read it')).toMatch(/^no/);
  });

  it('shows a preflight for a JSON PUT', () => {
    render(
      <CorsFigure
        input={{
          request: { method: 'PUT', contentType: 'application/json' },
          server: { allowOrigin: 'allowlist', allowMethods: 'PUT', allowHeaders: 'content-type' },
        }}
        controls={['method']}
        onChange={() => {}}
        caption={caption}
      />,
    );
    seekToEnd();
    expect(readout('Preflight')).toBe('passed');
    expect(readout('Page can read it')).toBe('yes');
    expect(screen.getByRole('group', { name: 'The page calls fetch()' })).toBeDefined();
  });
});
