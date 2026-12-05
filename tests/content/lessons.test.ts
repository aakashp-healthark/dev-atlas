import { describe, expect, it } from 'vitest';
import { locateLesson, parseLesson, subjects } from '../../src/content/registry';
import { figureModels } from '../../src/content/schema';

/**
 * Every written lesson must parse against the schema and agree with its subject outline.
 * Run on its own with `npm run validate`.
 */

/**
 * A sentence ends at `.`, `!` or `?`, perhaps followed by a closing bracket or quote, then
 * whitespace and the start of a new sentence: a capital, a digit, a backtick, an asterisk
 * (bold or emphasis), an opening bracket or an opening quote. A full stop inside a word,
 * a number or a URL ("4.5", "HTTP/1.1", "shop.example") is never followed by whitespace.
 */
const SENTENCE_BREAK = /(?<=[.!?][)"'”’]*)\s+(?=[A-Z0-9`*("“])/;
/** Abbreviations whose full stop does not end the sentence. */
const ABBREVIATION = /\b(?:e\.g|i\.e|vs|cf)\.$/i;

function sentences(paragraph: string): string[] {
  const out: string[] = [];
  for (const part of paragraph.split(SENTENCE_BREAK)) {
    const previous = out.at(-1);
    if (previous !== undefined && ABBREVIATION.test(previous)) {
      out[out.length - 1] = `${previous} ${part}`;
    } else if (part.trim() !== '') {
      out.push(part);
    }
  }
  return out;
}

/** The same test as the Markdown renderer: every line starts with "- ". */
const isList = (paragraph: string) => paragraph.split('\n').every((l) => l.startsWith('- '));

describe('sentence counter for step bodies', () => {
  it('splits at full stops, question marks and exclamation marks before a new sentence', () => {
    expect(sentences('One. Two? Three! Four.')).toHaveLength(4);
    expect(
      sentences('Watch it. `Retry-After` counts down. **Go deeper** shows more.'),
    ).toHaveLength(3);
    expect(sentences('It reads 20. 10 are allowed. (The rest wait.) “Most” is 20.')).toHaveLength(
      4,
    );
    expect(sentences('He said “stop.” Then it stopped.')).toHaveLength(2);
  });

  it('does not split abbreviations, numbers, versions, URLs or times', () => {
    expect(sentences('Pick a key, e.g. `user:42`, i.e. One per account.')).toHaveLength(1);
    expect(sentences('Compare cf. RFC 6585 and Fixed vs. Sliding windows.')).toHaveLength(1);
    expect(sentences('HTTP/1.1 and 0.003% stay whole, as do 1,000 and 4.5 s.')).toHaveLength(1);
    expect(sentences('Fetch `https://api.shop.example/orders` at 10:00:00 today.')).toHaveLength(1);
  });
});

for (const subject of subjects) {
  describe(`subject: ${subject.outline.id}`, () => {
    const lessonIds = new Set(subject.outline.parts.flatMap((p) => p.lessons.map((l) => l.id)));

    for (const [id, load] of Object.entries(subject.loaders)) {
      describe(`lesson: ${id}`, () => {
        it('matches the lesson schema', async () => {
          const { default: input } = await load();
          expect(() => parseLesson(input)).not.toThrow();
        });

        it('has the id it is registered under', async () => {
          const lesson = parseLesson((await load()).default);
          expect(lesson.id).toBe(id);
          expect(locateLesson(subject, id)).toBeDefined();
        });

        it('only lists prerequisites that exist in the outline', async () => {
          const lesson = parseLesson((await load()).default);
          for (const prerequisite of lesson.prerequisites) {
            expect(lessonIds, `unknown prerequisite "${prerequisite}"`).toContain(prerequisite);
          }
        });

        it('highlights code lines that exist', async () => {
          const lesson = parseLesson((await load()).default);
          for (const step of lesson.steps) {
            for (const visual of step.deeper?.visuals ?? []) {
              if (visual.widget !== 'code') continue;
              const lineCount = visual.data.code.split('\n').length;
              for (const line of visual.data.highlight) {
                expect(
                  line,
                  `step "${step.short}" highlights line ${line} of ${lineCount}`,
                ).toBeLessThanOrEqual(lineCount);
              }
            }
          }
        });

        it('keeps every step body to three sentences, or a list of at most five items', async () => {
          const lesson = parseLesson((await load()).default);
          lesson.steps.forEach((step, i) => {
            const label = `step ${i} "${step.short}"`;
            const prose = step.body.filter((p) => !isList(p)).flatMap(sentences);
            expect(prose.length, `${label} has ${prose.length} sentences`).toBeLessThanOrEqual(3);
            const items = step.body.filter(isList).flatMap((p) => p.split('\n'));
            expect(items.length, `${label} has ${items.length} list items`).toBeLessThanOrEqual(5);
          });
        });

        it('has figure presets that differ from each other', async () => {
          const lesson = parseLesson((await load()).default);
          const model = figureModels[lesson.figure.model];
          for (const step of lesson.steps) {
            if (!step.figure) continue;
            const states = step.figure.presets.map((p) =>
              JSON.stringify(model.scenario.parse(p.state)),
            );
            expect(new Set(states).size, `step "${step.short}" repeats a preset`).toBe(
              states.length,
            );
          }
        });
      });
    }
  });
}
