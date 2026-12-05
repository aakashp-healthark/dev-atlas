import { Component, Suspense, use, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { lessonPath, subjectPath, WRAP_UP } from '../app/paths';
import {
  getSubject,
  isWritten,
  loadLesson,
  locateLesson,
  type LessonLocation,
  type Subject,
} from '../content/registry';
import { useDocumentTitle } from '../engine/hooks';
import { progressKey } from '../engine/progress';
import { NotFoundPage } from '../pages/NotFoundPage';
import ui from '../styles/ui.module.css';
import { LessonOverview } from './LessonOverview';
import styles from './Player.module.css';
import { StepPlayer } from './StepPlayer';
import { WrapUp } from './WrapUp';

export function LessonPage() {
  const { subjectId, lessonId, stepParam } = useParams();
  const subject = getSubject(subjectId);
  const location = subject ? locateLesson(subject, lessonId) : undefined;

  if (!subject || !location) return <NotFoundPage />;
  if (!isWritten(subject, location.stub.id)) {
    return <PlannedLesson subject={subject} location={location} />;
  }

  return (
    <LessonErrorBoundary key={`${subject.outline.id}/${location.stub.id}`}>
      <Suspense fallback={<p className={styles.loading}>Loading lesson…</p>}>
        <LessonView subject={subject} location={location} stepParam={stepParam} />
      </Suspense>
    </LessonErrorBoundary>
  );
}

function LessonView({
  subject,
  location,
  stepParam,
}: {
  subject: Subject;
  location: LessonLocation;
  stepParam: string | undefined;
}) {
  const lesson = use(loadLesson(subject, location.stub.id));
  const ctx = {
    subject,
    location,
    lesson,
    progressKey: progressKey(subject.outline.id, lesson.id),
  };

  if (stepParam === undefined) return <LessonOverview ctx={ctx} />;
  if (stepParam === WRAP_UP) return <WrapUp ctx={ctx} />;

  const index = Number(stepParam) - 1;
  const step = Number.isInteger(index) ? lesson.steps[index] : undefined;
  if (!step) return <Navigate to={lessonPath(subject.outline.id, lesson.id)} replace />;

  return <StepPlayer ctx={ctx} index={index} step={step} />;
}

function PlannedLesson({ subject, location }: { subject: Subject; location: LessonLocation }) {
  useDocumentTitle(location.stub.title);
  return (
    <div className={styles.overview}>
      <nav className={ui.breadcrumb} aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to={subjectPath(subject.outline.id)}>{subject.outline.title}</Link>
      </nav>
      <p className={ui.eyebrow}>
        Lesson {location.number} · {location.part.title}
      </p>
      <h1 className={styles.overviewTitle}>{location.stub.title}</h1>
      <p className={ui.lead}>This lesson is planned but not written yet.</p>
      <p>
        <Link to={subjectPath(subject.outline.id)} className={ui.button}>
          Back to {subject.outline.title}
        </Link>
      </p>
    </div>
  );
}

interface BoundaryState {
  error: Error | null;
}

class LessonErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className={styles.errorBox} role="alert">
        <h1>This lesson could not be loaded</h1>
        <pre>{error.message}</pre>
        <p>
          <Link to="/" className={ui.button}>
            Back to all subjects
          </Link>
        </p>
      </div>
    );
  }
}
