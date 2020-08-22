import React, { HTMLProps, ReactNode, forwardRef } from 'react';

import styles from './Badge.module.scss';
import { cx, forwardRefWithAs } from './utils';

export type BadgeIntent = 'danger' | 'none';

export interface BadgeProps {
  intent?: BadgeIntent;
  children: ReactNode;
  pill?: boolean;
}

export const Badge = forwardRefWithAs<BadgeProps, 'span'>(
  (
    {
      as: Component = 'span',
      intent = 'none',
      pill = false,
      className,
      ...props
    },
    ref
  ) => {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(
          styles.badge,
          styles[`badge-${intent}`],
          pill && styles['badge-pill'],
          className
        )}
      />
    );
  }
);
