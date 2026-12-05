import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { kindLabels, kindStyle } from '../app/kinds';
import { lessonPath, stepPath, subjectPath, wrapUpPath } from '../app/paths';
import { useProgress } from '../engine/progress';
import ui from '../styles/ui.module.css';
import styles from './Player.module.css';
import type { LessonContext } from './types';

/** Header and step tabs shared by every step and the wrap-up. */
export function LessonFrame({
  ctx,
  current,
  children,
}: {
  ctx: LessonContext;
  current: number | 'wrap-up';
  children: ReactNode;
}) {
  const { subject, location, lesson } = ctx;
  const sid = subject.outline.id;

  return (
    <div className={styles.frame}>
      <header className={styles.frameHeader}>
        <nav className={ui.breadcrumb} aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link to={subjectPath(sid)}>{subject.outline.title}</Link>
          <span aria-hidden="true">/</span>
          <span>{location.part.title}</span>
        </nav>
        <h1 className={styles.frameTitle}>
          <Link to={lessonPath(sid, lesson.id)}>{lesson.title}</Link>
        </h1>
      </header>
      <StepTabs ctx={ctx} current={current} />
      {children}
    </div>
  );
}

function StepTabs({ ctx, current }: { ctx: LessonContext; current: number | 'wrap-up' }) {
  const { subject, lesson } = ctx;
  const sid = subject.outline.id;
  const progress = useProgress();
  const visited = new Set(progress[ctx.progressKey]?.visited ?? []);
  const listRef = useRef<HTMLOListElement>(null);
  const activeRef = useRef<HTMLAnchorElement>(null);

  // Keep the current tab in view inside the horizontally scrolling tab strip.
  useEffect(() => {
    const list = listRef.current;
    const active = activeRef.current;
    if (!list || !active) return;
    list.scrollLeft = active.offsetLeft - list.clientWidth / 2 + active.clientWidth / 2;
  }, [current]);

  return (
    <nav className={styles.tabs} aria-label="Lesson steps">
      <ol ref={listRef} className={styles.tabList}>
        {lesson.steps.map((step, i) => (
          <li key={i}>
            <Link
              ref={i === current ? activeRef : undefined}
              to={stepPath(sid, lesson.id, i)}
              className={styles.tab}
              style={kindStyle(step.kind)}
              aria-current={i === current ? 'step' : undefined}
              data-visited={visited.has(i) || undefined}
              title={`${kindLabels[step.kind]}: ${step.title}`}
            >
              <span className={styles.tabDot} aria-hidden="true" />
              <span className={styles.tabNum}>{i + 1}</span>
              {step.short}
            </Link>
          </li>
        ))}
        <li>
          <Link
            ref={current === 'wrap-up' ? activeRef : undefined}
            to={wrapUpPath(sid, lesson.id)}
            className={`${styles.tab} ${styles.wrapTab}`}
            aria-current={current === 'wrap-up' ? 'step' : undefined}
          >
            <span className={styles.tabDot} aria-hidden="true" />
            Wrap-up
          </Link>
        </li>
      </ol>
    </nav>
  );
}
