import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { FigureModel, Lesson, StepFigure } from '../content/schema';
import type { FigureProps } from '../widgets/figure';

/** Each figure loads with the first lesson that uses it, along with its model. */
export const figures: Record<FigureModel, LazyExoticComponent<ComponentType<FigureProps>>> = {
  'rate-limit': lazy(() => import('../widgets/RateLimitFigure')),
  cors: lazy(() => import('../widgets/CorsFigure')),
};

/** The step whose figure is showing at `index`: the step itself, or the last one before it that set one. */
export function figureOwner(lesson: Lesson, index: number): { owner: number; figure: StepFigure } {
  for (let i = index; i >= 0; i--) {
    const figure = lesson.steps[i]?.figure;
    if (figure) return { owner: i, figure };
  }
  // The schema requires the first step to set the figure.
  throw new Error(`Lesson "${lesson.id}" has no figure at or before step ${index + 1}`);
}
