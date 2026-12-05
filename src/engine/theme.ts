import { useSyncExternalStore } from 'react';
import { readJson, writeJson } from './storage';

export type Theme = 'light' | 'dark';

/** Must match the key read by the inline script in index.html. */
const KEY = 'dev-atlas:theme';

const media =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : undefined;

function storedTheme(): Theme | undefined {
  const value = readJson(KEY);
  return value === 'light' || value === 'dark' ? value : undefined;
}

function systemTheme(): Theme {
  return media?.matches ? 'dark' : 'light';
}

let theme: Theme = storedTheme() ?? systemTheme();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

// Follow the operating system until the reader picks a theme explicitly.
media?.addEventListener('change', () => {
  if (storedTheme() === undefined) {
    theme = systemTheme();
    emit();
  }
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setTheme(next: Theme): void {
  theme = next;
  writeJson(KEY, next);
  document.documentElement.dataset.theme = next;
  emit();
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    subscribe,
    () => theme,
    () => 'light',
  );
}
