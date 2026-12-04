import styles from './Badge.module.scss';

import { type ReactNode } from 'react';

import { useLocale } from './LocaleProvider';
import { numberText } from './numberText';
import { cx, withAs } from './utils';

export type BadgeIntent = 'danger' | 'warning' | 'success' | 'none';

export interface BadgeProps {
  intent?: BadgeIntent;
  children: ReactNode;
  pill?: boolean;
  /** Show the text in capitals. Default `true`. */
  uppercase?: boolean;
}

export const Badge = withAs<BadgeProps, 'span'>(
  ({
    as: Component = 'span',
    intent = 'none',
    pill = false,
    uppercase = true,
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
          !uppercase && styles['badge-keepCase'],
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
  gap?: string;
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
    gap = '2px',
    style,
    ...props
  }) {
    const locale = useLocale();
    return (
      <Component
        ref={ref}
        className={cx(styles.notificationBadge, className)}
        {...props}
        style={{ ['--notification-badge-gap' as string]: gap, ...style }}
      >
        {children}
        {count > 0 && (
          <Badge
            pill
            intent={intent}
            data-dot={dot}
            className={cx(pulse && 'dmk-animate-pulse')}
          >
            {!dot &&
              (max && count > max
                ? `${numberText(max, locale)}+`
                : numberText(count, locale))}
          </Badge>
        )}
      </Component>
    );
  },
);
