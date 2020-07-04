import React, { HTMLProps, forwardRef, ReactNode } from 'react';
import { cx, forwardRefWithAs } from './utils';
import styles from './Badge.module.css';

export interface BadgeProps {
  children: ReactNode;
}

export const Badge = forwardRefWithAs<BadgeProps, 'span'>(
  ({ as: Component = 'span', className, ...props }, ref) => {
    return (
      <Component ref={ref} {...props} className={cx(styles.badge, className)} />
    );
  }
);
