import styles from './Badge.module.scss';

import { type ReactNode } from 'react';

import { useLocale } from './LocaleProvider';
import { numberText } from './numberText';
import { useText } from './useText';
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
  /**
   * What screen readers hear for the badge. Defaults to the count in words,
   * like "4 new", or "New" with `dot`.
   */
  label?: string;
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
    label,
    pulse = false,
    gap,
    style,
    ...props
  }) {
    const locale = useLocale();
    const t = useText();
    const capped = max != null && count > max;
    const shownCount = capped
      ? `${numberText(max, locale)}+`
      : numberText(count, locale);
    const resolvedGap = gap ?? (dot ? undefined : '2px');
    return (
      <Component
        ref={ref}
        className={cx(styles.notificationBadge, className)}
        {...props}
        style={{
          ...(resolvedGap !== undefined
            ? { ['--notification-badge-gap' as string]: resolvedGap }
            : undefined),
          ...style,
        }}
      >
        {children}
        {count > 0 && (
          <>
            <Badge
              pill
              intent={intent}
              data-dot={dot}
              className={cx(pulse && 'dmk-animate-pulse')}
              // The number alone says too little, and the dot nothing, so
              // screen readers hear the text below.
              aria-hidden
            >
              {!dot && shownCount}
            </Badge>
            <span className={styles.hidden}>
              {' '}
              {label ??
                (dot
                  ? t('notificationBadge.new')
                  : t('notificationBadge.count', {
                      count: capped ? shownCount : count,
                    }))}
            </span>
          </>
        )}
      </Component>
    );
  },
);
