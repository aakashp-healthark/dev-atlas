import { z } from 'zod';
import {
  LessonSchema,
  SubjectSchema,
  type Lesson,
  type LessonInput,
  type LessonStub,
  type PartOutline,
  type SubjectOutline,
} from './schema';
import webFundamentals from './subjects/web-fundamentals';

export type LessonLoader = () => Promise<{ default: LessonInput }>;

export interface SubjectDefinition {
  outline: z.input<typeof SubjectSchema>;
  loaders: Record<string, LessonLoader>;
}

export interface Subject {
  outline: SubjectOutline;
  loaders: Record<string, LessonLoader>;
}

export interface LessonLocation {
  part: PartOutline;
  stub: LessonStub;
  /** 1-based position of the lesson across the whole subject. */
  number: number;
}

/** Subjects that are not written yet, shown on the home page. */
export const plannedSubjects = [
  { title: 'System Design', summary: 'Scaling, storage, messaging and whole-system designs.' },
  { title: 'DevOps', summary: 'Pipelines, containers, orchestration and operating in production.' },
  {
    title: 'AI / ML',
    summary: 'From gradient descent to transformers, trained live in the browser.',
  },
] as const;

function defineSubject(def: SubjectDefinition): Subject {
  const outline = SubjectSchema.parse(def.outline);
  const known = new Set(outline.parts.flatMap((p) => p.lessons.map((l) => l.id)));
  for (const id of Object.keys(def.loaders)) {
    if (!known.has(id))
      throw new Error(`Subject "${outline.id}" has a loader for unknown lesson "${id}"`);
  }
  return { outline, loaders: def.loaders };
}

export const subjects: Subject[] = [defineSubject(webFundamentals)];

export function getSubject(id: string | undefined): Subject | undefined {
  return subjects.find((s) => s.outline.id === id);
}

export function locateLesson(
  subject: Subject,
  lessonId: string | undefined,
): LessonLocation | undefined {
  let number = 0;
  for (const part of subject.outline.parts) {
    for (const stub of part.lessons) {
      number += 1;
      if (stub.id === lessonId) return { part, stub, number };
    }
  }
  return undefined;
}

export function isWritten(subject: Subject, lessonId: string): boolean {
  return lessonId in subject.loaders;
}

/** The next written lesson after `lessonId` in study order, if any. */
export function nextWrittenLesson(subject: Subject, lessonId: string): LessonStub | undefined {
  const all = subject.outline.parts.flatMap((p) => p.lessons);
  const index = all.findIndex((l) => l.id === lessonId);
  return all.slice(index + 1).find((l) => isWritten(subject, l.id));
}

export class LessonValidationError extends Error {
  constructor(lessonId: string, details: string) {
    super(`Lesson "${lessonId}" does not match the lesson schema:\n${details}`);
    this.name = 'LessonValidationError';
  }
}

export function parseLesson(input: LessonInput): Lesson {
  const result = LessonSchema.safeParse(input);
  if (!result.success) {
    throw new LessonValidationError(String(input.id), z.prettifyError(result.error));
  }
  return result.data;
}

const cache = new Map<string, Promise<Lesson>>();

/** Loads and validates a lesson. The promise is cached so it is stable across renders. */
export function loadLesson(subject: Subject, lessonId: string): Promise<Lesson> {
  const key = `${subject.outline.id}/${lessonId}`;
  let promise = cache.get(key);
  if (!promise) {
    const loader = subject.loaders[lessonId];
    promise = loader
      ? loader().then((m) => parseLesson(m.default))
      : Promise.reject(new Error(`Lesson "${lessonId}" is not written yet`));
    cache.set(key, promise);
  }
  return promise;
}
