/**
 * Reading progress, stored in localStorage under one versioned key.
 * Keys are "<subject>/<lesson>". Step indexes are 0-based.
 */
import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { readJson, writeJson } from './storage';

const KEY = 'dev-atlas:progress:v1';

const LessonProgressSchema = z.object({
  visited: z.array(z.number().int().nonnegative()),
  lastStep: z.number().int().nonnegative(),
  completedAt: z.string().optional(),
});
const ProgressSchema = z.record(z.string(), LessonProgressSchema);

export type LessonProgress = z.infer<typeof LessonProgressSchema>;
export type Progress = z.infer<typeof ProgressSchema>;

function load(): Progress {
  const parsed = ProgressSchema.safeParse(readJson(KEY));
  // Missing or corrupted data starts fresh instead of breaking the app.
  return parsed.success ? parsed.data : {};
}

let state: Progress = load();
const listeners = new Set<() => void>();

function commit(next: Progress) {
  state = next;
  writeJson(KEY, next);
  for (const listener of listeners) listener();
}

function onStorage(event: StorageEvent) {
  // Another tab changed progress.
  if (event.key === KEY) {
    state = load();
    for (const listener of listeners) listener();
  }
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

export function progressKey(subjectId: string, lessonId: string): string {
  return `${subjectId}/${lessonId}`;
}

export function markVisited(key: string, step: number): void {
  const current = state[key] ?? { visited: [], lastStep: 0 };
  const seen = current.visited.includes(step);
  if (seen && current.lastStep === step) return;
  commit({
    ...state,
    [key]: {
      ...current,
      visited: seen ? current.visited : [...current.visited, step].sort((a, b) => a - b),
      lastStep: step,
    },
  });
}

export function markCompleted(key: string, at: Date = new Date()): void {
  const current = state[key] ?? { visited: [], lastStep: 0 };
  commit({ ...state, [key]: { ...current, completedAt: at.toISOString() } });
}

export function resetLesson(key: string): void {
  if (!(key in state)) return;
  const next = { ...state };
  delete next[key];
  commit(next);
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

/** Test helper: re-read storage, as on a fresh page load. */
export function reloadProgressForTests(): void {
  state = load();
}
