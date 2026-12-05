import { lazy, Suspense } from 'react';
import type { Lesson, Visual } from '../content/schema';
import { CodeBlock } from './CodeBlock';
import { CompareTable } from './CompareTable';
import { RequestView } from './RequestView';
import { SceneDiagram } from './SceneDiagram';
import { SequenceDiagram } from './SequenceDiagram';

// Playgrounds bring their simulator with them, so they load only on the steps that use them.
const CorsPlayground = lazy(() =>
  import('./CorsPlayground').then((m) => ({ default: m.CorsPlayground })),
);

const RateLimitSimulator = lazy(() =>
  import('./RateLimitSimulator').then((m) => ({ default: m.RateLimitSimulator })),
);

/** Picks the widget for a step's visual. */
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
    case 'playground':
      return (
        <Suspense fallback={<p>Loading the playground…</p>}>
          <CorsPlayground data={visual.data} />
        </Suspense>
      );
    case 'simulator':
      return (
        <Suspense fallback={<p>Loading the simulator…</p>}>
          <RateLimitSimulator data={visual.data} />
        </Suspense>
      );
    case 'scene':
      return <SceneDiagram data={visual.data} />;
    default: {
      const unknown: never = visual;
      throw new Error(`No widget for visual ${JSON.stringify(unknown)}`);
    }
  }
}
