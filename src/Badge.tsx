import React, { HTMLProps, forwardRef } from 'react';
import { cx } from './utils';
import styles from './Badge.module.css';

type Props = HTMLProps<HTMLDivElement>;

export const Badge = forwardRef<HTMLDivElement, Props>(
  ({ className, ...props }, ref) => {
    return <div ref={ref} {...props} className={cx(styles.badge, className)} />;
  }
);
