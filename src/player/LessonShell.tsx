import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ContentsTree, type Place } from '../app/ContentsTree';
import { lessonCode, partInk } from '../app/numbering';
import { Icon } from '../ui/Icon';
import styles from './Lesson.module.css';
import type { LessonContext } from './types';

export interface PagerLink {
  to: string;
  label: string;
}

/**
 * The lesson page: contents on the left, the figure and its readouts in the middle,
 * the step's words on the right, and a running foot. On a phone it becomes one column:
 * the words, the figure, then everything else, with Back and Next always in reach.
 */
export function LessonShell({
  ctx,
  place,
  main,
  lead,
  extras,
  prev,
  next,
}: {
  ctx: LessonContext;
  place: Place;
  main: ReactNode;
  /** The step's heading and words: first on a phone. */
  lead?: ReactNode;
  /** Predictions, comparisons and the pager: after the figure on a phone. */
  extras?: ReactNode;
  prev?: PagerLink;
  next?: PagerLink;
}) {
  const { subject, lesson, location } = ctx;
  const drawer = useRef<HTMLDialogElement>(null);
  const code = lessonCode(subject, lesson.id);
  const total = lesson.steps.length;
  const where =
    typeof place === 'number'
      ? `Step ${place + 1} of ${total}`
      : place === 'wrap-up'
        ? 'Wrap-up'
        : 'Overview';

  function openContents() {
    const dialog = drawer.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeContents() {
    const dialog = drawer.current;
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  return (
    <div className={styles.shell} style={partInk(location.part)} data-place={typeof place}>
      <div className={styles.bar}>
        <button type="button" className={styles.barButton} onClick={openContents}>
          <Icon name="menu" size={14} />
          Contents
        </button>
        <span className={styles.barWhere}>{where}</span>
      </div>

      <div className={styles.navCol}>
        <ContentsTree subject={subject} lesson={lesson} place={place} />
      </div>

      <div className={styles.mainCol}>{main}</div>

      {(lead || extras) && (
        <div className={styles.asideCol}>
          {lead && <div className={styles.lead}>{lead}</div>}
          <div className={styles.extras}>
            {extras}
            {(prev || next) && (
              <nav className={styles.pager} aria-label="Steps">
                {prev && (
                  <Link to={prev.to} className={styles.back} rel="prev">
                    <Icon name="arrowLeft" size={14} />
                    <span className={styles.pagerLabel}>{prev.label}</span>
                  </Link>
                )}
                {next && (
                  <Link to={next.to} className={styles.next} rel="next">
                    <span className={styles.pagerLabel}>{next.label}</span>
                    <Icon name="arrowRight" size={14} />
                  </Link>
                )}
              </nav>
            )}
          </div>
        </div>
      )}

      <footer className={styles.foot}>
        <span className={styles.footLesson}>Dev Atlas · Lesson {code}</span>
        <span className={styles.footKeys} aria-hidden="true">
          <kbd>←</kbd> <kbd>→</kbd> step
          {typeof place === 'number' && (
            <>
              {' · '}
              <kbd>R</kbd> replay · <kbd>Space</kbd> pause
            </>
          )}
        </span>
        <span className={styles.footWhere}>[{where}]</span>
        <span className={styles.footPager}>
          {prev && (
            <Link to={prev.to} className={styles.back} aria-label={`Back: ${prev.label}`}>
              <Icon name="arrowLeft" size={14} />
              Back
            </Link>
          )}
          <span className={styles.footCount}>{where}</span>
          {next && (
            <Link to={next.to} className={styles.next} aria-label={`Next: ${next.label}`}>
              Next
              <Icon name="arrowRight" size={14} />
            </Link>
          )}
        </span>
      </footer>

      <dialog
        ref={drawer}
        className={styles.drawer}
        aria-label="Contents"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeContents();
        }}
      >
        <div className={styles.drawerBody}>
          <button
            type="button"
            className={styles.drawerClose}
            onClick={closeContents}
            aria-label="Close contents"
          >
            <Icon name="close" size={16} />
          </button>
          <ContentsTree
            subject={subject}
            lesson={lesson}
            place={place}
            onNavigate={closeContents}
          />
        </div>
      </dialog>
    </div>
  );
}
