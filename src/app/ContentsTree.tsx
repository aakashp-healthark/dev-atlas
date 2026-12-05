import { useId, useState } from 'react';
import { Link } from 'react-router';
import { isWritten, type Subject } from '../content/registry';
import type { Lesson } from '../content/schema';
import { useProgress, progressKey } from '../engine/progress';
import { Icon } from '../ui/Icon';
import { lessonState } from './lessonState';
import { lessonCode, partInk, partNumber } from './numbering';
import { lessonPath, stepPath, wrapUpPath } from './paths';
import styles from './Contents.module.css';

export type Place = number | 'overview' | 'wrap-up';

/**
 * The subject as a file tree: parts hold lessons, and the open lesson holds its steps.
 * The reader's part starts open; any other part opens on demand.
 */
export function ContentsTree({
  subject,
  lesson,
  place,
  onNavigate,
}: {
  subject: Subject;
  /** The open lesson, if any. Its steps are listed under it. */
  lesson?: Lesson;
  place?: Place;
  /** Called when a link is followed, so a drawer can close. */
  onNavigate?: () => void;
}) {
  const progress = useProgress();
  const sid = subject.outline.id;
  const currentPart = lesson
    ? subject.outline.parts.find((p) => p.lessons.some((l) => l.id === lesson.id))?.id
    : undefined;
  const [open, setOpen] = useState<Set<string>>(() => new Set(currentPart ? [currentPart] : []));
  const [shownPart, setShownPart] = useState(currentPart);
  // Moving to a lesson in another part opens that part too.
  if (shownPart !== currentPart) {
    setShownPart(currentPart);
    if (currentPart && !open.has(currentPart)) setOpen(new Set([...open, currentPart]));
  }
  const headingId = useId();

  function toggle(partId: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(partId)) next.delete(partId);
      else next.add(partId);
      return next;
    });
  }

  const visited = lesson ? new Set(progress[progressKey(sid, lesson.id)]?.visited ?? []) : null;

  return (
    <nav className={styles.contents} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Contents
      </h2>
      <ol className={styles.parts}>
        {subject.outline.parts.map((part) => {
          const isOpen = open.has(part.id);
          const done = part.lessons.filter(
            (l) => lessonState(subject, l.id, progress) === 'completed',
          ).length;
          const listId = `${headingId}-${part.id}`;
          return (
            <li
              key={part.id}
              className={styles.part}
              style={partInk(part)}
              data-current={part.id === currentPart || undefined}
            >
              <button
                type="button"
                className={styles.partRow}
                aria-expanded={isOpen}
                aria-controls={listId}
                onClick={() => toggle(part.id)}
              >
                <span className={styles.partNum}>{partNumber(part)}.</span>
                <span className={styles.partTitle}>{part.title}</span>
                <span className={styles.leader} aria-hidden="true" />
                <span className={styles.count}>
                  <span className={styles.visuallyHidden}>
                    {done} of {part.lessons.length} lessons completed
                  </span>
                  <span aria-hidden="true">
                    {done}/{part.lessons.length}
                  </span>
                </span>
              </button>

              {isOpen && (
                <ol id={listId} className={styles.lessons}>
                  {part.lessons.map((stub) => {
                    const code = lessonCode(subject, stub.id);
                    const written = isWritten(subject, stub.id);
                    const isCurrent = stub.id === lesson?.id;
                    const state = lessonState(subject, stub.id, progress);
                    return (
                      <li key={stub.id}>
                        {written ? (
                          <Link
                            to={lessonPath(sid, stub.id)}
                            className={styles.lessonRow}
                            aria-current={isCurrent && place === 'overview' ? 'page' : undefined}
                            data-current={isCurrent || undefined}
                            onClick={onNavigate}
                          >
                            <span className={styles.mark}>
                              <Icon
                                name={
                                  isCurrent
                                    ? 'chevronDown'
                                    : state === 'completed'
                                      ? 'done'
                                      : 'chevronRight'
                                }
                                size={12}
                              />
                            </span>
                            <span className={styles.code}>{code}</span>
                            <span className={styles.lessonTitle}>{stub.title}</span>
                          </Link>
                        ) : (
                          <span className={styles.lessonRow} data-planned>
                            <span className={styles.mark}>
                              <Icon name="planned" size={12} />
                            </span>
                            <span className={styles.code}>{code}</span>
                            <span className={styles.lessonTitle}>
                              {stub.title}
                              <span className={styles.visuallyHidden}> (planned)</span>
                            </span>
                          </span>
                        )}

                        {isCurrent && lesson && visited && (
                          <ol className={styles.steps}>
                            {lesson.steps.map((step, i) => {
                              const here = place === i;
                              const seen = visited.has(i);
                              return (
                                <li key={i}>
                                  <Link
                                    to={stepPath(sid, lesson.id, i)}
                                    className={styles.stepRow}
                                    aria-current={here ? 'step' : undefined}
                                    data-seen={seen || undefined}
                                    onClick={onNavigate}
                                  >
                                    <span className={styles.mark}>
                                      <Icon
                                        name={here ? 'here' : seen ? 'done' : 'open'}
                                        size={12}
                                      />
                                    </span>
                                    <span className={styles.visuallyHidden}>
                                      {here ? 'Current step: ' : seen ? 'Seen: ' : ''}
                                    </span>
                                    {step.short}
                                  </Link>
                                </li>
                              );
                            })}
                            <li>
                              <Link
                                to={wrapUpPath(sid, lesson.id)}
                                className={styles.stepRow}
                                aria-current={place === 'wrap-up' ? 'step' : undefined}
                                onClick={onNavigate}
                              >
                                <span className={styles.mark}>
                                  <Icon name={place === 'wrap-up' ? 'here' : 'open'} size={12} />
                                </span>
                                Wrap-up
                              </Link>
                            </li>
                          </ol>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
