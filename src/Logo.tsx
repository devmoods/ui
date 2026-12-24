import { type ReactNode } from 'react';

import { cx, withAs } from './utils';

export interface LogoProps {
  size?: number | 'inherit';
  /** Your own name. Without it, the name of this library is shown. */
  name?: ReactNode;
}

export const Logo = withAs<LogoProps, 'div'>(function Logo({
  as: Component = 'div',
  size = 'inherit',
  name = '@devmoods/ui',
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
        // Dark on light pages and light in dark mode, as the gray scale
        // flips. The text is the surface color, so it is the opposite.
        background: 'var(--colors-gray-80)',
        color: 'var(--colors-surface)',
        fontSize: size,
        padding: '12px',
        fontWeight: 600,
        letterSpacing: -2,
        transform: 'rotate(1deg)',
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
