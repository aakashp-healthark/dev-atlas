import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SequenceDataSchema } from '../../src/content/schema';
import { SequenceDiagram } from '../../src/widgets/SequenceDiagram';

const data = SequenceDataSchema.parse({
  actors: [
    { id: 'page', label: 'Page', kind: 'page' },
    { id: 'api', label: 'API', kind: 'server' },
  ],
  messages: [
    { from: 'page', to: 'api', label: 'GET /orders' },
    { from: 'api', to: 'page', label: '200 OK', kind: 'response' },
    { from: 'page', to: 'page', label: 'Render', kind: 'internal', status: 'blocked' },
  ],
});

const states = () =>
  screen.getAllByRole('listitem').flatMap((li) => li.getAttribute('data-state') ?? []);

describe('SequenceDiagram', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists every message as text, in order, with its route', () => {
    render(<SequenceDiagram data={data} />);
    const messages = screen.getByRole('list', { name: 'Messages, in order' });
    expect(messages.textContent).toContain('Page to API: GET /orders');
    expect(messages.textContent).toContain('API to Page: 200 OK');
    expect(messages.textContent).toContain('Page: Render');
    expect(messages.textContent).toContain('Blocked');
  });

  it('plays the messages one at a time', () => {
    render(<SequenceDiagram data={data} />);
    expect(states()).toEqual(['pending', 'pending', 'pending']);
    act(() => vi.advanceTimersByTime(300));
    expect(states()).toEqual(['current', 'pending', 'pending']);
    act(() => vi.advanceTimersByTime(1000));
    expect(states()).toEqual(['shown', 'current', 'pending']);
    act(() => vi.advanceTimersByTime(1000));
    expect(states()).toEqual(['shown', 'shown', 'shown']);
    expect(screen.getByRole('button', { name: 'Replay' })).toBeDefined();
  });

  it('steps and shows all on request', () => {
    render(<SequenceDiagram data={data} />);
    fireEvent.click(screen.getByRole('button', { name: 'Step' }));
    expect(screen.getByText('1 of 3 messages')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDefined();
    // Stepping pauses playback.
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('1 of 3 messages')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(states()).toEqual(['shown', 'shown', 'shown']);
  });

  it('starts with everything shown when autoplay is off', () => {
    render(<SequenceDiagram data={data} autoplay={false} />);
    expect(states()).toEqual(['shown', 'shown', 'shown']);
  });

  it('starts with everything shown when the user prefers reduced motion', () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      render(<SequenceDiagram data={data} />);
      expect(states()).toEqual(['shown', 'shown', 'shown']);
    } finally {
      window.matchMedia = original;
    }
  });
});
