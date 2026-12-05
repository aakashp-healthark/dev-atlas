import type { CSSProperties } from 'react';
import type { StepKind } from '../content/schema';

export const kindLabels: Record<StepKind, string> = {
  setup: 'Setup',
  problem: 'Problem',
  attack: 'Attack',
  defense: 'Defence',
  mechanism: 'How it works',
  technique: 'Technique',
  tradeoff: 'Trade-off',
  insight: 'Insight',
  practice: 'In practice',
  quiz: 'Quiz',
  recap: 'Recap',
};

/** Sets the `--kind` custom property to the colour token for a step kind. */
export function kindStyle(kind: StepKind): CSSProperties {
  return { '--kind': `var(--kind-${kind})` } as CSSProperties;
}
