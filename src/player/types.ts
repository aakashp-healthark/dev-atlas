import type { LessonLocation, Subject } from '../content/registry';
import type { Lesson } from '../content/schema';

/** Everything a lesson screen needs, resolved once by LessonPage. */
export interface LessonContext {
  subject: Subject;
  location: LessonLocation;
  lesson: Lesson;
  progressKey: string;
}
