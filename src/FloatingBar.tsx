import styles from './FloatingBar.module.scss';

import { FloatingPlace } from './FloatingPlace';
import { cx, withAs } from './utils';

// oxlint-disable-next-line typescript/no-empty-object-type -- public, and apps can extend it
export interface FloatingBarProps {}

/**
 * A round bar at the bottom of a page, over the content. It holds buttons
 * and text. Put it last on the page, next to a `FloatingButton` if there is
 * one.
 */
export const FloatingBar = withAs<FloatingBarProps, 'div'>(
  function FloatingBar({ as: Component = 'div', className, ...props }) {
    return (
      <FloatingPlace side="start">
        <Component {...props} className={cx(styles.bar, className)} />
      </FloatingPlace>
    );
  },
);
