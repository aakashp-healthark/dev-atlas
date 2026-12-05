/**
 * Lesson and subject schemas.
 *
 * Lessons are plain TypeScript data validated by these zod schemas. The authoring
 * guide lives in docs/lesson-format.md; keep the two in sync.
 */
import { z } from 'zod';
import { CorsScenarioSchema, corsControls } from '../models/cors/scenario';
import { RateLimitScenarioSchema, rateLimitControls } from '../models/rate-limit/scenario';

// ── Primitives ────────────────────────────────────────────────────────────────

const Id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'ids are kebab-case, e.g. "same-origin"');
const Text = z.string().trim().min(1);

// ── Step building blocks ──────────────────────────────────────────────────────

export const stepKinds = [
  'setup',
  'problem',
  'attack',
  'defense',
  'mechanism',
  'technique',
  'tradeoff',
  'insight',
  'practice',
  'quiz',
  'recap',
] as const;
export const StepKindSchema = z.enum(stepKinds);

export const CalloutSchema = z.object({
  kind: z.enum(['warn', 'tip', 'insight']),
  text: Text,
});

export const PredictSchema = z
  .object({
    question: Text,
    options: z.array(Text).min(2).max(5),
    answer: z.number().int().nonnegative(),
    explain: Text,
  })
  .refine((p) => p.answer < p.options.length, {
    message: 'answer must be the index of one of the options',
    path: ['answer'],
  });

export const SourceSchema = z.object({
  id: Id,
  title: Text,
  url: z.url({ protocol: /^https$/ }),
});

// ── Widget data ───────────────────────────────────────────────────────────────

export const actorKinds = ['page', 'browser', 'server', 'attacker', 'proxy', 'cache'] as const;

export const SequenceDataSchema = z
  .object({
    actors: z
      .array(
        z.object({
          id: Id,
          label: Text,
          /** Second line under the label, usually the origin. */
          sub: z.string().optional(),
          kind: z.enum(actorKinds),
        }),
      )
      .min(2),
    messages: z
      .array(
        z.object({
          from: Id,
          to: Id,
          label: Text,
          detail: z.string().optional(),
          kind: z.enum(['request', 'response', 'preflight', 'internal', 'note']).default('request'),
          /** ok: worked as intended. blocked: stopped by the browser. failed: an error. danger: worked, but should not have. */
          status: z.enum(['ok', 'blocked', 'failed', 'danger']).default('ok'),
          highlight: z.boolean().default(false),
        }),
      )
      .min(1),
  })
  .superRefine((data, ctx) => {
    const ids = new Set(data.actors.map((a) => a.id));
    data.messages.forEach((m, i) => {
      for (const end of ['from', 'to'] as const) {
        if (!ids.has(m[end])) {
          ctx.addIssue({
            code: 'custom',
            message: `unknown actor "${m[end]}"`,
            path: ['messages', i, end],
          });
        }
      }
    });
  });

const HeaderSchema = z.object({
  name: Text,
  value: z.string(),
  highlight: z.boolean().default(false),
  note: z.string().optional(),
});

const HttpMessageSchema = z.object({
  /** Request line or status line, e.g. "GET /orders HTTP/1.1" or "HTTP/1.1 200 OK". */
  line: Text,
  headers: z.array(HeaderSchema).default([]),
  body: z.string().optional(),
});

export const RequestDataSchema = z
  .object({
    request: HttpMessageSchema.optional(),
    response: HttpMessageSchema.optional(),
    verdict: z.object({ allowed: z.boolean(), text: Text }).optional(),
  })
  .refine((d) => d.request !== undefined || d.response !== undefined, {
    message: 'a request visual needs a request, a response, or both',
  });

export const CompareDataSchema = z.discriminatedUnion('source', [
  /** Render the lesson's `alternatives` list as a comparison table. */
  z.object({ source: z.literal('alternatives') }),
  z
    .object({
      source: z.literal('table'),
      columns: z.array(Text).min(1),
      rows: z
        .array(
          z.object({
            cells: z.array(z.string()),
            tone: z.enum(['good', 'bad', 'neutral']).default('neutral'),
          }),
        )
        .min(1),
    })
    .superRefine((t, ctx) => {
      t.rows.forEach((row, i) => {
        if (row.cells.length !== t.columns.length) {
          ctx.addIssue({
            code: 'custom',
            message: `row has ${row.cells.length} cells but there are ${t.columns.length} columns`,
            path: ['rows', i, 'cells'],
          });
        }
      });
    }),
]);

export const codeLanguages = [
  'ts',
  'js',
  'http',
  'json',
  'python',
  'shell',
  'html',
  'text',
] as const;

export const CodeDataSchema = z.object({
  language: z.enum(codeLanguages),
  code: Text,
  /** 1-based line numbers to emphasise. */
  highlight: z.array(z.number().int().positive()).default([]),
  caption: z.string().optional(),
});

export const sceneNodeKinds = ['client', 'attacker', 'edge', 'gateway', 'server', 'store'] as const;

/** Boxes on a grid, links between them, and requests that travel along paths. */
export const SceneDataSchema = z
  .object({
    columns: z.number().int().min(2).max(6),
    rows: z.number().int().min(1).max(5),
    nodes: z
      .array(
        z.object({
          id: Id,
          label: Text,
          sub: z.string().optional(),
          kind: z.enum(sceneNodeKinds),
          /** 0-based grid position. */
          col: z.number().int().nonnegative(),
          row: z.number().int().nonnegative(),
        }),
      )
      .min(2),
    links: z.array(z.object({ from: Id, to: Id })).default([]),
    flows: z
      .array(
        z.object({
          /** Node ids, in the order the request visits them. */
          path: z.array(Id).min(2),
          label: Text,
          status: z.enum(['ok', 'blocked', 'failed', 'danger']).default('ok'),
          /** Seconds into each animation cycle when this request starts. */
          start: z.number().nonnegative().default(0),
        }),
      )
      .min(1),
  })
  .superRefine((scene, ctx) => {
    const ids = new Set(scene.nodes.map((n) => n.id));
    scene.nodes.forEach((n, i) => {
      if (n.col >= scene.columns || n.row >= scene.rows) {
        ctx.addIssue({
          code: 'custom',
          message: `node "${n.id}" is outside the ${scene.columns} × ${scene.rows} grid`,
          path: ['nodes', i],
        });
      }
    });
    const check = (id: string, path: (string | number)[]) => {
      if (!ids.has(id)) ctx.addIssue({ code: 'custom', message: `unknown node "${id}"`, path });
    };
    scene.links.forEach((l, i) => {
      check(l.from, ['links', i, 'from']);
      check(l.to, ['links', i, 'to']);
    });
    scene.flows.forEach((f, i) => f.path.forEach((id, j) => check(id, ['flows', i, 'path', j])));
  });

export const VisualSchema = z.discriminatedUnion('widget', [
  z.object({ widget: z.literal('sequence'), data: SequenceDataSchema }),
  z.object({ widget: z.literal('request'), data: RequestDataSchema }),
  z.object({ widget: z.literal('compare'), data: CompareDataSchema }),
  z.object({ widget: z.literal('code'), data: CodeDataSchema }),
  z.object({ widget: z.literal('scene'), data: SceneDataSchema }),
]);

// ── The lesson's live figure ──────────────────────────────────────────────────

/**
 * Each lesson has one live figure: a simulation run by a tested model. Steps set its
 * state; the figure plays it. `scenario` validates a state, `controls` lists the
 * settings a step may let the reader change.
 */
export const figureModels = {
  'rate-limit': { scenario: RateLimitScenarioSchema, controls: rateLimitControls },
  cors: { scenario: CorsScenarioSchema, controls: corsControls },
} as const;
export type FigureModel = keyof typeof figureModels;
const figureModelIds = Object.keys(figureModels) as [FigureModel, ...FigureModel[]];

/** A partial scenario for the lesson's figure model, checked against it in LessonSchema. */
const FigureState = z.record(z.string(), z.unknown());

export const StepFigureSchema = z.object({
  /** What the figure runs at this step. Anything left out takes the model's default. */
  state: FigureState.default({}),
  /** One sentence under the figure: what it shows at this step. */
  caption: Text,
  /** Settings the reader may change at this step. */
  controls: z.array(z.string()).default([]),
  /** Other states to compare, listed beside the step text. */
  presets: z
    .array(z.object({ label: Text.max(32), note: z.string().optional(), state: FigureState }))
    .default([]),
});

// ── Step and lesson ───────────────────────────────────────────────────────────

/** A short step paragraph: what to watch, not a reference manual. */
const StepParagraph = Text.max(360, 'step paragraphs stay short; move detail to "deeper"');

export const StepSchema = z.object({
  kind: StepKindSchema,
  /** Contents label: one to three words. */
  short: Text.max(22),
  title: Text,
  /** One to three short paragraphs in limited Markdown. */
  body: z.array(StepParagraph).min(1).max(3),
  callout: CalloutSchema.optional(),
  /** The figure's state at this step. Left out, the step keeps the previous step's figure. */
  figure: StepFigureSchema.optional(),
  predict: PredictSchema.optional(),
  /** Depth on demand: longer explanation, tables, code and HTTP, shown when the reader asks. */
  deeper: z
    .object({
      body: z.array(Text).default([]),
      visuals: z.array(VisualSchema).default([]),
    })
    .optional(),
  /** Ids from `lesson.sources`. */
  sources: z.array(Id).default([]),
});

export const AlternativeSchema = z.object({
  name: Text,
  howItWorks: Text,
  pros: z.array(Text).min(1),
  cons: z.array(Text).min(1),
  useWhen: Text,
});

export const LessonSchema = z
  .object({
    id: Id,
    title: Text,
    summary: Text,
    level: z.enum(['beginner', 'intermediate', 'advanced']),
    minutes: z.number().int().positive(),
    /** Lesson ids in the same subject. */
    prerequisites: z.array(Id).default([]),
    goals: z.array(z.object({ text: Text, step: z.number().int().nonnegative() })).min(1),
    status: z.enum(['draft', 'reviewed']),
    /** The lesson's live figure: which model it runs, and its name. */
    figure: z.object({ model: z.enum(figureModelIds), title: Text }),
    steps: z.array(StepSchema).min(1),
    alternatives: z.array(AlternativeSchema).default([]),
    reviewCards: z.array(z.object({ q: Text, a: Text })).min(1),
    sources: z.array(SourceSchema).min(1),
  })
  .superRefine((lesson, ctx) => {
    const sourceIds = new Set<string>();
    lesson.sources.forEach((s, i) => {
      if (sourceIds.has(s.id)) {
        ctx.addIssue({
          code: 'custom',
          message: `duplicate source id "${s.id}"`,
          path: ['sources', i, 'id'],
        });
      }
      sourceIds.add(s.id);
    });

    lesson.goals.forEach((g, i) => {
      if (g.step >= lesson.steps.length) {
        ctx.addIssue({
          code: 'custom',
          message: `goal points at step ${g.step}, but the lesson has ${lesson.steps.length} steps`,
          path: ['goals', i, 'step'],
        });
      }
    });

    lesson.steps.forEach((step, i) => {
      step.sources.forEach((id, j) => {
        if (!sourceIds.has(id)) {
          ctx.addIssue({
            code: 'custom',
            message: `unknown source "${id}"`,
            path: ['steps', i, 'sources', j],
          });
        }
      });
      step.deeper?.visuals.forEach((visual, j) => {
        if (
          visual.widget === 'compare' &&
          visual.data.source === 'alternatives' &&
          lesson.alternatives.length === 0
        ) {
          ctx.addIssue({
            code: 'custom',
            message: 'compare visual uses "alternatives", but lesson.alternatives is empty',
            path: ['steps', i, 'deeper', 'visuals', j],
          });
        }
      });

      if (i === 0 && !step.figure) {
        ctx.addIssue({
          code: 'custom',
          message: 'the first step must set the figure',
          path: ['steps', 0, 'figure'],
        });
      }
      if (!step.figure) return;
      const model = figureModels[lesson.figure.model];
      const states = [step.figure.state, ...step.figure.presets.map((p) => p.state)];
      states.forEach((state, j) => {
        const parsed = model.scenario.safeParse(state);
        if (!parsed.success) {
          ctx.addIssue({
            code: 'custom',
            message: `figure state does not fit the "${lesson.figure.model}" model: ${z.prettifyError(parsed.error)}`,
            path: ['steps', i, 'figure', j === 0 ? 'state' : `presets.${j - 1}`],
          });
        }
      });
      const allowed = new Set<string>(model.controls);
      step.figure.controls.forEach((control, j) => {
        if (!allowed.has(control)) {
          ctx.addIssue({
            code: 'custom',
            message: `"${control}" is not a control of the "${lesson.figure.model}" model`,
            path: ['steps', i, 'figure', 'controls', j],
          });
        }
      });
    });
  });

// ── Subject outline ───────────────────────────────────────────────────────────

export const SubjectSchema = z
  .object({
    id: Id,
    title: Text,
    summary: Text,
    parts: z
      .array(
        z.object({
          id: Id,
          num: z.string().regex(/^\d{2}$/),
          title: Text,
          summary: Text,
          lessons: z.array(z.object({ id: Id, title: Text })).min(1),
        }),
      )
      .min(1),
  })
  .superRefine((subject, ctx) => {
    const seen = new Set<string>();
    subject.parts.forEach((part, p) => {
      part.lessons.forEach((lesson, l) => {
        if (seen.has(lesson.id)) {
          ctx.addIssue({
            code: 'custom',
            message: `duplicate lesson id "${lesson.id}"`,
            path: ['parts', p, 'lessons', l, 'id'],
          });
        }
        seen.add(lesson.id);
      });
    });
  });

// ── Types ─────────────────────────────────────────────────────────────────────

/** What authors write. Defaults are optional here. */
export type LessonInput = z.input<typeof LessonSchema>;
/** What the app renders, after parsing. Defaults are filled in. */
export type Lesson = z.output<typeof LessonSchema>;
export type Step = Lesson['steps'][number];
export type StepKind = z.output<typeof StepKindSchema>;
export type Visual = z.output<typeof VisualSchema>;
export type SequenceData = z.output<typeof SequenceDataSchema>;
export type RequestData = z.output<typeof RequestDataSchema>;
export type CompareData = z.output<typeof CompareDataSchema>;
export type CodeData = z.output<typeof CodeDataSchema>;
export type StepFigure = z.output<typeof StepFigureSchema>;
export type SceneData = z.output<typeof SceneDataSchema>;
export type Alternative = z.output<typeof AlternativeSchema>;
export type Source = z.output<typeof SourceSchema>;

export type SubjectOutline = z.output<typeof SubjectSchema>;
export type PartOutline = SubjectOutline['parts'][number];
export type LessonStub = PartOutline['lessons'][number];
