import styles from './MobileTabBar.module.scss';

import { type ElementType, type ReactNode, useRef } from 'react';

import { NotificationBadge } from './Badge';
import { isEmptyNode } from './isEmptyNode';
import { responsiveCss } from './responsiveCss';
import { useInertWhileAway } from './useInertWhileAway';
import { type ResponsiveValue } from './useResponsiveValue';
import { useText } from './useText';
import { cx, withAs } from './utils';

export interface MobileTabBarProps {
  /**
   * The screens it shows on. Default: only on phones, `[true, false, false]`.
   * It makes no room on the other ones.
   */
  show?: ResponsiveValue<boolean>;
}

/**
 * Links to the main pages of an app, at the bottom of the screen on phones. Put
 * it last, after the page, or in the first view of a `MobileNavigationStack`
 * after the `MobilePage`. Then a page that opens over it covers it.
 */
export const MobileTabBar = withAs<MobileTabBarProps, 'nav'>(
  function MobileTabBar({
    as: Component = 'nav',
    show = [true, false, false],
    className,
    ...props
  }) {
    const text = useText();
    const ref = useRef<HTMLDivElement>(null);
    useInertWhileAway(ref);

    const screens = [0, 1, 2].filter((i) =>
      Array.isArray(show) ? show[i] : show,
    );

    return (
      <div
        ref={ref}
        className={styles.place}
        style={{
          display: responsiveCss(show, (isOn) => (isOn ? 'block' : 'none')),
        }}
        // For the CSS that makes room in the page before it.
        data-screens={screens.join(' ')}
      >
        <Component
          aria-label={text('mobileTabBar.label')}
          {...props}
          className={cx(styles.bar, className)}
        />
      </div>
    );
  },
);

export interface MobileTabBarItemProps {
  icon: ReactNode;
  /** Shows in place of `icon` on the page that shows, like a filled one. */
  activeIcon?: ReactNode;
  /** A short name, on one line. */
  children: ReactNode;
  /** Shows a number on the icon, like new messages. Nothing for `0`. */
  count?: number;
  /** What screen readers hear for the count. Default: like "4 new". */
  countLabel?: string;
}

/**
 * One link in a `MobileTabBar`. Set `aria-current="page"` on the one for the
 * page that shows. `NavLink` in React Router does it by itself.
 */
export const MobileTabBarItem = withAs<MobileTabBarItemProps, 'a'>(
  function MobileTabBarItem({
    as: Component = 'a',
    icon,
    activeIcon,
    count = 0,
    countLabel,
    className,
    children,
    ...props
  }) {
    const hasActiveIcon = !isEmptyNode(activeIcon);

    return (
      <Component
        // A button in a form must not submit it.
        type={(Component as ElementType) === 'button' ? 'button' : undefined}
        draggable={false}
        {...props}
        className={cx(styles.item, className)}
      >
        {/* First, so screen readers hear the name before the count. */}
        <span className={styles.label}>{children}</span>{' '}
        <NotificationBadge
          as="span"
          className={styles.icon}
          count={count}
          max={99}
          label={countLabel}
        >
          <span
            className={cx(styles.picture, hasActiveIcon && styles.restIcon)}
            aria-hidden
          >
            {icon}
          </span>
          {hasActiveIcon && (
            <span className={cx(styles.picture, styles.activeIcon)} aria-hidden>
              {activeIcon}
            </span>
          )}
        </NotificationBadge>
      </Component>
    );
  },
);
