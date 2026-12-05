import { describe, expect, it } from 'vitest';
import { LessonSchema, SubjectSchema, type LessonInput } from '../../src/content/schema';

/** A minimal valid lesson; each test breaks one thing. */
function lesson(overrides: Partial<LessonInput> = {}): LessonInput {
  return {
    id: 'sample',
    title: 'Sample',
    summary: 'A sample lesson.',
    level: 'beginner',
    minutes: 5,
    status: 'draft',
    goals: [{ text: 'Learn the sample', step: 0 }],
    metrics: [{ key: 'read', label: 'Readable' }],
    steps: [
      {
        kind: 'setup',
        short: 'Start',
        title: 'Start',
        body: ['Hello.'],
        metrics: { read: 'Yes' },
        visual: {
          widget: 'sequence',
          data: {
            actors: [
              { id: 'a', label: 'A', kind: 'page' },
              { id: 'b', label: 'B', kind: 'server' },
            ],
            messages: [{ from: 'a', to: 'b', label: 'GET /' }],
          },
        },
        sources: ['spec'],
      },
    ],
    reviewCards: [{ q: 'Q?', a: 'A.' }],
    sources: [{ id: 'spec', title: 'Spec', url: 'https://example.com/spec' }],
    ...overrides,
  };
}

function issues(input: LessonInput): string[] {
  const result = LessonSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.message);
}

describe('LessonSchema', () => {
  it('accepts a valid lesson and fills in defaults', () => {
    const parsed = LessonSchema.parse(lesson());
    expect(parsed.prerequisites).toEqual([]);
    expect(parsed.alternatives).toEqual([]);
    expect(parsed.steps[0]?.changes).toEqual([]);
  });

  it('rejects a goal that points past the last step', () => {
    expect(issues(lesson({ goals: [{ text: 'Too far', step: 3 }] }))).toContain(
      'goal points at step 3, but the lesson has 1 steps',
    );
  });

  it('rejects a step that cites an unknown source', () => {
    const base = lesson();
    const step = { ...base.steps[0]!, sources: ['missing'] };
    expect(issues({ ...base, steps: [step] })).toContain('unknown source "missing"');
  });

  it('rejects an undeclared metric', () => {
    const base = lesson();
    const step = { ...base.steps[0]!, metrics: { latency: 5 } };
    expect(issues({ ...base, steps: [step] })).toContain(
      'metric "latency" is not declared in lesson.metrics',
    );
  });

  it('rejects a message between unknown actors', () => {
    const base = lesson();
    const step = {
      ...base.steps[0]!,
      visual: {
        widget: 'sequence' as const,
        data: {
          actors: [
            { id: 'a', label: 'A', kind: 'page' as const },
            { id: 'b', label: 'B', kind: 'server' as const },
          ],
          messages: [{ from: 'a', to: 'c', label: 'GET /' }],
        },
      },
    };
    expect(issues({ ...base, steps: [step] })).toContain('unknown actor "c"');
  });

  it('rejects a change line without +, - or ~', () => {
    const base = lesson();
    const step = { ...base.steps[0]!, changes: ['Added a header'] };
    expect(issues({ ...base, steps: [step] })).toContain('changes start with "+ ", "- " or "~ "');
  });

  it('rejects a predict answer outside the options', () => {
    const base = lesson();
    const step = {
      ...base.steps[0]!,
      predict: { question: 'Q?', options: ['a', 'b'], answer: 2, explain: 'Because.' },
    };
    expect(issues({ ...base, steps: [step] })).toContain(
      'answer must be the index of one of the options',
    );
  });

  it('rejects a table row with the wrong number of cells', () => {
    const base = lesson();
    const step = {
      ...base.steps[0]!,
      visual: {
        widget: 'compare' as const,
        data: { source: 'table' as const, columns: ['A', 'B'], rows: [{ cells: ['only one'] }] },
      },
    };
    expect(issues({ ...base, steps: [step] })).toContain('row has 1 cells but there are 2 columns');
  });

  it('rejects an alternatives table when the lesson has no alternatives', () => {
    const base = lesson();
    const step = {
      ...base.steps[0]!,
      visual: { widget: 'compare' as const, data: { source: 'alternatives' as const } },
    };
    expect(issues({ ...base, steps: [step] })).toContain(
      'compare visual uses "alternatives", but lesson.alternatives is empty',
    );
  });

  it('rejects non-https source links', () => {
    expect(
      LessonSchema.safeParse(
        lesson({ sources: [{ id: 'spec', title: 'Spec', url: 'http://example.com' }] }),
      ).success,
    ).toBe(false);
  });
});

describe('SubjectSchema', () => {
  it('rejects duplicate lesson ids across parts', () => {
    const result = SubjectSchema.safeParse({
      id: 'subject',
      title: 'Subject',
      summary: 'A subject.',
      parts: [
        {
          id: 'one',
          num: '01',
          title: 'One',
          summary: 'One.',
          lessons: [{ id: 'same', title: 'A' }],
        },
        {
          id: 'two',
          num: '02',
          title: 'Two',
          summary: 'Two.',
          lessons: [{ id: 'same', title: 'B' }],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});
