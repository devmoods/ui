import { type ReactNode } from 'react';

import styles from './Badge.module.scss';
import { cx, withAs } from './utils';

export type BadgeIntent = 'danger' | 'warning' | 'success' | 'none';

export interface BadgeProps {
  intent?: BadgeIntent;
  children: ReactNode;
  pill?: boolean;
}

export const Badge = withAs<BadgeProps, 'span'>(
  ({
    as: Component = 'span',
    intent = 'none',
    pill = false,
    className,
    ref,
    ...props
  }) => {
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
  intent?: BadgeIntent;
  max?: number;
  dot?: boolean;
  pulse?: boolean;
}

export const NotificationBadge = withAs<NotificationBadgeProps, 'div'>(
  function NotificationBadge({
    as: Component = 'div',
    ref,
    count,
    intent = 'danger',
    max,
    children,
    className,
    dot = false,
    pulse = false,
    ...props
  }) {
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
            intent={intent}
            data-dot={dot}
            className={cx(pulse && 'dmk-animate-pulse')}
          >
            {!dot && <>{max && count > max ? <>{max}+</> : <>{count}</>}</>}
          </Badge>
        )}
      </Component>
    );
  },
);
