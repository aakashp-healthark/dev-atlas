import { useEffect } from 'react';
import { useNavigate } from 'react-router';

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · Dev Atlas` : 'Dev Atlas';
  }, [title]);
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** Left and right arrow keys move between steps. */
export function useArrowNavigation(prev: string | undefined, next: string | undefined): void {
  const navigate = useNavigate();
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // Widgets that use the arrow keys themselves (such as a chart) call preventDefault.
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        isTyping(event.target)
      )
        return;
      if (event.key === 'ArrowLeft' && prev) {
        event.preventDefault();
        void navigate(prev);
      } else if (event.key === 'ArrowRight' && next) {
        event.preventDefault();
        void navigate(next);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, prev, next]);
}
