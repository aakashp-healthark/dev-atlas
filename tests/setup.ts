import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Most tests run in jsdom; a few (such as tests/deploy) run in plain Node.
if (typeof window !== 'undefined') {
  // jsdom does not implement scrolling.
  window.scrollTo = () => {};

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });
}
