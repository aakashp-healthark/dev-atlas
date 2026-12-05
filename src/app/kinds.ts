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
