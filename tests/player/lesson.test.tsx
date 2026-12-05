import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { getSubject, loadLesson } from '../../src/content/registry';
import { reloadProgressForTests } from '../../src/engine/progress';

// The first dynamic import of a lesson is slow under the test transformer; warm it up once.
beforeAll(async () => {
  const subject = getSubject('web-fundamentals');
  if (!subject) throw new Error('web-fundamentals subject missing');
  await loadLesson(subject, 'cors');
});

/** Lessons load with React's `use()`, which suspends; render inside an awaited act so it can resume. */
async function renderAt(path: string) {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
  });
}

describe('app routes', () => {
  beforeEach(() => {
    localStorage.clear();
    reloadProgressForTests();
  });

  it('lists the subject on the home page', async () => {
    await renderAt('/');
    expect(screen.getByRole('link', { name: /Web Dev Fundamentals/ })).toBeDefined();
  });

  it('shows written and planned lessons on the subject page', async () => {
    await renderAt('/web-fundamentals');
    expect(screen.getByRole('link', { name: /CORS/ })).toBeDefined();
    expect(screen.queryByRole('link', { name: /DNS resolution/ })).toBeNull();
    expect(screen.getByText('DNS resolution')).toBeDefined();
  });

  it('shows the lesson overview with goals', async () => {
    await renderAt('/web-fundamentals/cors');
    expect(
      await screen.findByRole('heading', { level: 1, name: /Cross-Origin Resource Sharing/ }),
    ).toBeDefined();
    expect(screen.getByRole('link', { name: 'Start' })).toBeDefined();
    expect(screen.getByRole('link', { name: /The reflected-origin trap/ })).toBeDefined();
    expect(screen.getByRole('navigation', { name: 'Contents' })).toBeDefined();
  });

  it('plays a step and moves on with the arrow key', async () => {
    const user = userEvent.setup();
    await renderAt('/web-fundamentals/cors/1');
    expect(
      await screen.findByRole('heading', { level: 2, name: /What counts as an origin/ }),
    ).toBeDefined();
    expect(screen.getAllByText(/Step 1 of 17/).length).toBeGreaterThan(0);
    expect(await screen.findByText(/^Figure 1:/)).toBeDefined();

    await user.keyboard('{ArrowRight}');
    expect(
      await screen.findByRole('heading', { level: 2, name: /cannot read the API/ }),
    ).toBeDefined();
  });

  it('reveals the answer to a prediction', async () => {
    const user = userEvent.setup();
    await renderAt('/web-fundamentals/cors/1');
    await user.click(await screen.findByRole('button', { name: /No, the host is different/ }));
    expect(screen.getByText('Correct.')).toBeDefined();
  });

  it('records progress and marks the lesson complete from the wrap-up', async () => {
    const user = userEvent.setup();
    await renderAt('/web-fundamentals/cors/wrap-up');
    await user.click(await screen.findByRole('button', { name: 'Mark lesson complete' }));
    expect(screen.getByText(/Completed on/)).toBeDefined();
  });

  it('redirects an out-of-range step to the overview', async () => {
    await renderAt('/web-fundamentals/cors/99');
    expect(await screen.findByRole('link', { name: 'Start' })).toBeDefined();
  });

  it('shows a planned lesson as not written yet', async () => {
    await renderAt('/web-fundamentals/dns');
    expect(screen.getByText(/This lesson is planned but not written yet\./)).toBeDefined();
  });

  it('shows 404 for unknown pages', async () => {
    await renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'This page does not exist' })).toBeDefined();
  });
});
