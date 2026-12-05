import { describe, expect, it } from 'vitest';
import { locateLesson, parseLesson, subjects } from '../../src/content/registry';

/**
 * Every written lesson must parse against the schema and agree with its subject outline.
 * Run on its own with `npm run validate`.
 */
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
            if (step.visual.widget !== 'code') continue;
            const lineCount = step.visual.data.code.split('\n').length;
            for (const line of step.visual.data.highlight) {
              expect(
                line,
                `step "${step.short}" highlights line ${line} of ${lineCount}`,
              ).toBeLessThanOrEqual(lineCount);
            }
          }
        });
      });
    }
  });
}
