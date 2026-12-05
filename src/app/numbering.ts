import type { CSSProperties } from 'react';
import type { Subject } from '../content/registry';
import type { PartOutline } from '../content/schema';

/** Section numbers, as in a standards document: part 5, lesson 5.2, step 5.2.3. */

export function partNumber(part: PartOutline): number {
  return Number(part.num);
}

export function lessonCode(subject: Subject, lessonId: string): string | undefined {
  for (const part of subject.outline.parts) {
    const index = part.lessons.findIndex((l) => l.id === lessonId);
    if (index >= 0) return `${partNumber(part)}.${index + 1}`;
  }
  return undefined;
}

/** Sets `--part` to the ink of a part, for everything inside the element. */
export function partInk(part: PartOutline): CSSProperties {
  const n = ((partNumber(part) - 1) % 6) + 1;
  return { '--part': `var(--part-${n})` } as CSSProperties;
}
