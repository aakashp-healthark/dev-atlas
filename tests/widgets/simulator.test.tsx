import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SimulatorDataSchema } from '../../src/content/schema';
import { RateLimitSimulator } from '../../src/widgets/RateLimitSimulator';

const data = SimulatorDataSchema.parse({
  model: 'rate-limit',
  presets: [
    {
      label: 'Steady',
      note: 'Twice the limit, evenly spread.',
      scenario: { algorithm: 'fixed-window', limit: 10, windowSeconds: 10, rate: 2 },
    },
    {
      label: 'Edge burst',
      scenario: { algorithm: 'fixed-window', limit: 10, windowSeconds: 10, traffic: 'boundary' },
    },
    {
      label: 'Queue',
      scenario: { algorithm: 'leaky-bucket', burst: 5, traffic: 'bursts', rate: 2 },
    },
  ],
});

/** The value shown for a stat, such as "Allowed". */
function stat(label: string | RegExp) {
  const term = screen.getByText(label, { selector: 'dt' });
  return term.nextElementSibling?.textContent ?? '';
}

const response = () => screen.getByRole('region', { name: 'Response for the selected request' });

describe('RateLimitSimulator', () => {
  it('runs the first preset and shows its counts', () => {
    render(<RateLimitSimulator data={data} />);
    expect(screen.getByRole('button', { name: 'Steady', pressed: true })).toBeDefined();
    expect(screen.getByText('Twice the limit, evenly spread.')).toBeDefined();
    expect(stat('Sent')).toBe('60');
    expect(stat('Allowed')).toBe('30');
    expect(stat('Rejected')).toBe('30');
  });

  it('shows the 429 response for the first rejected request', () => {
    render(<RateLimitSimulator data={data} />);
    const region = response();
    expect(within(region).getByText('Request 11, at 5.00 s.', { exact: false })).toBeDefined();
    expect(within(region).getByText('HTTP/1.1 429 Too Many Requests')).toBeDefined();
    expect(within(region).getByText(/Retry-After/)).toBeDefined();
  });

  it('flags a window that lets through more than the limit', async () => {
    const user = userEvent.setup();
    render(<RateLimitSimulator data={data} />);
    await user.click(screen.getByRole('button', { name: 'Edge burst' }));
    expect(stat('Most in any 10 s')).toMatch(/^20/);
    expect(stat('Most in any 10 s')).toMatch(/Over the limit/);

    await user.selectOptions(screen.getByLabelText('Algorithm'), 'sliding-log');
    expect(screen.getByRole('button', { name: 'Edge burst', pressed: false })).toBeDefined();
    expect(stat('Most in any 10 s')).not.toMatch(/Over the limit/);
  });

  it('shows the queue size and the longest wait for a leaky bucket', async () => {
    const user = userEvent.setup();
    render(<RateLimitSimulator data={data} />);
    await user.click(screen.getByRole('button', { name: 'Queue' }));
    expect(screen.getByLabelText('Queue size')).toBeDefined();
    expect(stat('Longest wait')).toMatch(/s$/);
  });

  it('moves between requests with the arrow keys', () => {
    render(<RateLimitSimulator data={data} />);
    const chart = screen.getByRole('group', { name: /Requests over time/ });
    fireEvent.keyDown(chart, { key: 'Home' });
    expect(within(response()).getByText('HTTP/1.1 200 OK')).toBeDefined();
    expect(within(response()).getByText('Request 1, at 0.00 s.', { exact: false })).toBeDefined();
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(within(response()).getByText('Request 2, at 0.50 s.', { exact: false })).toBeDefined();
  });

  it('lists every request in the table view', () => {
    render(<RateLimitSimulator data={data} />);
    const table = screen.getByRole('table');
    // A header row, plus one row per request.
    expect(within(table).getAllByRole('row')).toHaveLength(61);
  });
});
