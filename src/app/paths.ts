/** URL builders. Step numbers in URLs are 1-based; step indexes in code are 0-based. */

export const WRAP_UP = 'wrap-up';

export function subjectPath(subjectId: string): string {
  return `/${subjectId}`;
}

export function lessonPath(subjectId: string, lessonId: string): string {
  return `/${subjectId}/${lessonId}`;
}

export function stepPath(subjectId: string, lessonId: string, stepIndex: number): string {
  return `/${subjectId}/${lessonId}/${stepIndex + 1}`;
}

export function wrapUpPath(subjectId: string, lessonId: string): string {
  return `/${subjectId}/${lessonId}/${WRAP_UP}`;
}
