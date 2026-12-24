import { type ReactNode } from 'react';

import { cx, withAs } from './utils';

export interface LogoProps {
  size?: number | 'inherit';
  /** Your own name. Without it, the logo of this library is shown. */
  name?: ReactNode;
}

// A "d" with a smile in it, for "dev" and "moods". The same shapes are in
// public/favicon.svg, in fixed colors. Here they use the colors of the
// theme, and grow with the text.
function Mark() {
  return (
    <svg
      viewBox="0 0 32 32"
      width="1.5em"
      height="1.5em"
      fill="none"
      strokeLinecap="round"
      aria-hidden
      style={{ flexShrink: 0, stroke: 'var(--colors-on-primary)' }}
    >
      <rect
        width="32"
        height="32"
        rx="7.5"
        stroke="none"
        style={{ fill: 'var(--colors-primary)' }}
      />
      <path
        strokeWidth="3"
        d="M22.5 6.5v19M22.5 18.75a6.75 6.75 0 1 1-13.5 0a6.75 6.75 0 1 1 13.5 0z"
      />
      <path strokeWidth="2" d="M13 19.25a2.75 2.75 0 0 0 5.5 0" />
    </svg>
  );
}

// The mark is ours, so it is only in the default name. An app with its own
// name or children gets plain text.
function LibraryName() {
  return (
    <span
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.4em',
        lineHeight: 1.5,
      }}
    >
      <Mark />
      {/* Cut with "…" when there is no room, so the mark is kept. */}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        @devmoods/ui
      </span>
    </span>
  );
}

export const Logo = withAs<LogoProps, 'div'>(function Logo({
  as: Component = 'div',
  size = 'inherit',
  name = <LibraryName />,
  className,
  style,
  children,
  ...props
}) {
  return (
    <Component
      {...props}
      style={{
        display: 'inline-block',
        maxWidth: '100%',
        minWidth: 0,
        // The color of the text around it, so it can be read on a header
        // in any color.
        color: 'inherit',
        fontSize: size,
        // Makes a link around the logo tall enough to tap.
        padding: '12px 0',
        fontWeight: 600,
        letterSpacing: '-0.03em',
        userSelect: 'none',
        whiteSpace: 'nowrap',
        ...style,
      }}
      className={cx('tx-fade-in', className)}
    >
      {children ?? name}
    </Component>
  );
});
