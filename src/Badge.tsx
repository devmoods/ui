import type * as React from 'react';

import styles from './Badge.module.scss';
import { cx, forwardRefWithAs } from './utils';

export type BadgeIntent = 'danger' | 'warning' | 'success' | 'none';

export interface BadgeProps {
  intent?: BadgeIntent;
  children: React.ReactNode;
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
    ref,
  ) => {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(
          styles.badge,
          styles[`badge-${intent}`],
          pill && styles['badge-pill'],
          className,
        )}
      />
    );
  },
);

export interface NotificationBadgeProps {
  count: number;
  max?: number;
  dot?: boolean;
  pulse?: boolean;
}

export const NotificationBadge = forwardRefWithAs<
  NotificationBadgeProps,
  'div'
>(function NotificationBadge(
  {
    as: Component = 'div',
    count,
    max,
    children,
    className,
    dot = false,
    pulse = false,
    ...props
  },
  ref,
) {
  return (
    <Component
      ref={ref}
      className={cx(styles.notificationBadge, className)}
      {...props}
    >
      {children}
      {count > 0 && (
        <Badge
          pill
          intent="danger"
          data-dot={dot}
          className={cx(pulse && 'dmk-animate-pulse')}
        >
          {!dot && <>{max && count > max ? <>{max}+</> : <>{count}</>}</>}
        </Badge>
      )}
    </Component>
  );
});
