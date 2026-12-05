import type { Lesson, Visual } from '../content/schema';
import { CodeBlock } from './CodeBlock';
import { CompareTable } from './CompareTable';
import { RequestView } from './RequestView';
import { SequenceList } from './SequenceList';

/** Picks the widget for a step's visual. */
export function VisualStage({ visual, lesson }: { visual: Visual; lesson: Lesson }) {
  switch (visual.widget) {
    case 'sequence':
      return <SequenceList data={visual.data} />;
    case 'request':
      return <RequestView data={visual.data} />;
    case 'compare':
      return <CompareTable data={visual.data} alternatives={lesson.alternatives} />;
    case 'code':
      return <CodeBlock data={visual.data} />;
    default: {
      const unknown: never = visual;
      throw new Error(`No widget for visual ${JSON.stringify(unknown)}`);
    }
  }
}
