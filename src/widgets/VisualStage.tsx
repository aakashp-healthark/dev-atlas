import type { Lesson, Visual } from '../content/schema';
import { CodeBlock } from './CodeBlock';
import { CompareTable } from './CompareTable';
import { RequestView } from './RequestView';
import { SceneDiagram } from './SceneDiagram';
import { SequenceDiagram } from './SequenceDiagram';

/** Picks the widget for a visual in a step's detail. */
export function VisualStage({ visual, lesson }: { visual: Visual; lesson: Lesson }) {
  switch (visual.widget) {
    case 'sequence':
      return <SequenceDiagram data={visual.data} />;
    case 'request':
      return <RequestView data={visual.data} />;
    case 'compare':
      return <CompareTable data={visual.data} alternatives={lesson.alternatives} />;
    case 'code':
      return <CodeBlock data={visual.data} />;
    case 'scene':
      return <SceneDiagram data={visual.data} />;
    default: {
      const unknown: never = visual;
      throw new Error(`No widget for visual ${JSON.stringify(unknown)}`);
    }
  }
}
