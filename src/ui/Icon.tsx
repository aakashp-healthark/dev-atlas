import type { SVGProps } from 'react';

/**
 * Small line icons, drawn on a 16-unit grid in the current text colour.
 * Decorative by default: give the surrounding control its accessible name.
 */
const paths = {
  /** A step or lesson the reader has seen. */
  done: <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />,
  /** Where the reader is. */
  here: <path d="M5 3.5 11.5 8 5 12.5Z" fill="currentColor" />,
  /** Not visited yet. */
  open: <circle cx="8" cy="8" r="3.25" />,
  /** Planned, not written. */
  planned: <path d="M4.5 8h7" />,
  chevronRight: <path d="M6 3.5 10.5 8 6 12.5" />,
  chevronDown: <path d="M3.5 6 8 10.5 12.5 6" />,
  arrowLeft: <path d="M13 8H3.5M7.5 4 3.5 8l4 4" />,
  arrowRight: <path d="M3 8h9.5M8.5 4l4 4-4 4" />,
  play: <path d="M5 3.5 12 8 5 12.5Z" fill="currentColor" />,
  pause: <path d="M5.5 3.5v9M10.5 3.5v9" />,
  replay: (
    <>
      <path d="M3.5 8a4.5 4.5 0 1 0 1.4-3.3" />
      <path d="M4.5 2.5v2.5H7" />
    </>
  ),
  check: <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />,
  cross: <path d="M4 4l8 8M12 4l-8 8" />,
  menu: <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  sun: (
    <>
      <circle cx="8" cy="8" r="2.75" />
      <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
    </>
  ),
  moon: <path d="M13 9.6A5.5 5.5 0 0 1 6.4 3a5.5 5.5 0 1 0 6.6 6.6Z" />,
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 16,
  ...rest
}: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
