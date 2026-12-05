import { beforeEach, describe, expect, it } from 'vitest';
import {
  markCompleted,
  markVisited,
  reloadProgressForTests,
  resetLesson,
  type Progress,
} from '../../src/engine/progress';

const KEY = 'dev-atlas:progress:v1';

function stored(): Progress {
  return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Progress;
}

describe('progress store', () => {
  beforeEach(() => {
    localStorage.clear();
    reloadProgressForTests();
  });

  it('records visited steps once, in order, and the last step', () => {
    markVisited('web/cors', 2);
    markVisited('web/cors', 0);
    markVisited('web/cors', 2);
    expect(stored()['web/cors']).toEqual({ visited: [0, 2], lastStep: 2 });
  });

  it('marks a lesson complete with a timestamp', () => {
    markVisited('web/cors', 0);
    markCompleted('web/cors', new Date('2026-12-02T10:00:00Z'));
    expect(stored()['web/cors']?.completedAt).toBe('2026-12-02T10:00:00.000Z');
  });

  it('resets one lesson without touching others', () => {
    markVisited('web/cors', 1);
    markVisited('web/csrf', 1);
    resetLesson('web/cors');
    expect(Object.keys(stored())).toEqual(['web/csrf']);
  });

  it('starts fresh when stored data is corrupted', () => {
    localStorage.setItem(KEY, '{"web/cors": {"visited": "not a list"}}');
    reloadProgressForTests();
    markVisited('web/cors', 0);
    expect(stored()).toEqual({ 'web/cors': { visited: [0], lastStep: 0 } });
  });

  it('starts fresh when stored data is not JSON', () => {
    localStorage.setItem(KEY, 'not json');
    reloadProgressForTests();
    markVisited('web/cors', 3);
    expect(stored()['web/cors']?.visited).toEqual([3]);
  });
});
