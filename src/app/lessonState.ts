import type { Subject } from '../content/registry';
import { isWritten } from '../content/registry';
import { progressKey, type Progress } from '../engine/progress';

export type LessonState = 'planned' | 'not-started' | 'in-progress' | 'completed';

export const lessonStateLabels: Record<LessonState, string> = {
  planned: 'Planned',
  'not-started': 'Not started',
  'in-progress': 'In progress',
  completed: 'Completed',
};

export function lessonState(subject: Subject, lessonId: string, progress: Progress): LessonState {
  if (!isWritten(subject, lessonId)) return 'planned';
  const entry = progress[progressKey(subject.outline.id, lessonId)];
  if (entry?.completedAt) return 'completed';
  if (entry && entry.visited.length > 0) return 'in-progress';
  return 'not-started';
}

export function subjectStats(subject: Subject, progress: Progress) {
  const ids = subject.outline.parts.flatMap((p) => p.lessons.map((l) => l.id));
  const states = ids.map((id) => lessonState(subject, id, progress));
  return {
    total: ids.length,
    written: states.filter((s) => s !== 'planned').length,
    completed: states.filter((s) => s === 'completed').length,
  };
}
