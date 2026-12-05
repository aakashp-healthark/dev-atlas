import { describe, expect, it } from 'vitest';
import { LessonSchema, SubjectSchema, type LessonInput } from '../../src/content/schema';

type StepInput = LessonInput['steps'][number];

const sequence = {
  widget: 'sequence' as const,
  data: {
    actors: [
      { id: 'a', label: 'A', kind: 'page' as const },
      { id: 'b', label: 'B', kind: 'server' as const },
    ],
    messages: [{ from: 'a', to: 'b', label: 'GET /' }],
  },
};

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
    figure: { model: 'rate-limit', title: 'Requests through a limiter' },
    steps: [
      {
        kind: 'setup',
        short: 'Start',
        title: 'Start',
        body: ['Hello.'],
        figure: { state: { algorithm: 'fixed-window' }, caption: 'A fixed window.' },
        deeper: { visuals: [sequence] },
        sources: ['spec'],
      },
    ],
    reviewCards: [{ q: 'Q?', a: 'A.' }],
    sources: [{ id: 'spec', title: 'Spec', url: 'https://example.com/spec' }],
    ...overrides,
  };
}

/** The sample lesson with its first step changed. */
function withStep(change: (step: StepInput) => StepInput): LessonInput {
  const base = lesson();
  return { ...base, steps: [change(base.steps[0]!)] };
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
    expect(parsed.steps[0]?.figure?.controls).toEqual([]);
    expect(parsed.steps[0]?.figure?.presets).toEqual([]);
    expect(parsed.steps[0]?.deeper?.body).toEqual([]);
  });

  it('rejects a goal that points past the last step', () => {
    expect(issues(lesson({ goals: [{ text: 'Too far', step: 3 }] }))).toContain(
      'goal points at step 3, but the lesson has 1 steps',
    );
  });

  it('rejects a step that cites an unknown source', () => {
    expect(issues(withStep((s) => ({ ...s, sources: ['missing'] })))).toContain(
      'unknown source "missing"',
    );
  });

  it('requires the first step to set the figure', () => {
    expect(issues(withStep((s) => ({ ...s, figure: undefined })))).toContain(
      'the first step must set the figure',
    );
  });

  it('rejects a figure state that does not fit the model', () => {
    const found = issues(
      withStep((s) => ({ ...s, figure: { state: { algorithm: 'magic' }, caption: 'Broken.' } })),
    );
    expect(
      found.some((m) => m.startsWith('figure state does not fit the "rate-limit" model')),
    ).toBe(true);
  });

  it('rejects a preset state that does not fit the model', () => {
    const found = issues(
      withStep((s) => ({
        ...s,
        figure: {
          state: {},
          caption: 'Fine.',
          presets: [{ label: 'Too fast', state: { rate: 500 } }],
        },
      })),
    );
    expect(found.some((m) => m.startsWith('figure state does not fit'))).toBe(true);
  });

  it('rejects a control the model does not have', () => {
    expect(
      issues(
        withStep((s) => ({
          ...s,
          figure: { state: {}, caption: 'Fine.', controls: ['pageOrigin'] },
        })),
      ),
    ).toContain('"pageOrigin" is not a control of the "rate-limit" model');
  });

  it('rejects a step paragraph that is too long for a step', () => {
    expect(issues(withStep((s) => ({ ...s, body: ['x'.repeat(361)] })))).toContain(
      'step paragraphs stay short; move detail to "deeper"',
    );
  });

  it('rejects a message between unknown actors', () => {
    const broken = {
      ...sequence,
      data: { ...sequence.data, messages: [{ from: 'a', to: 'c', label: 'GET /' }] },
    };
    expect(issues(withStep((s) => ({ ...s, deeper: { visuals: [broken] } })))).toContain(
      'unknown actor "c"',
    );
  });

  it('rejects a predict answer outside the options', () => {
    const predict = { question: 'Q?', options: ['a', 'b'], answer: 2, explain: 'Because.' };
    expect(issues(withStep((s) => ({ ...s, predict })))).toContain(
      'answer must be the index of one of the options',
    );
  });

  it('rejects a table row with the wrong number of cells', () => {
    const table = {
      widget: 'compare' as const,
      data: { source: 'table' as const, columns: ['A', 'B'], rows: [{ cells: ['only one'] }] },
    };
    expect(issues(withStep((s) => ({ ...s, deeper: { visuals: [table] } })))).toContain(
      'row has 1 cells but there are 2 columns',
    );
  });

  it('rejects an alternatives table when the lesson has no alternatives', () => {
    const compare = { widget: 'compare' as const, data: { source: 'alternatives' as const } };
    expect(issues(withStep((s) => ({ ...s, deeper: { visuals: [compare] } })))).toContain(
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
