import styles from './VisuallyHidden.module.scss';

import { cx, withAs } from './utils';

export interface VisuallyHiddenProps {
  /**
   * Show the content while it, or something in it, has focus. Use it for a
   * skip link.
   */
  focusable?: boolean;
}

export const VisuallyHidden = withAs<VisuallyHiddenProps, 'div'>(
  function VisuallyHidden({
    as: Component = 'div',
    className,
    ref,
    focusable = false,
    ...props
  }) {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(
          focusable ? styles.focusable : styles.visuallyHidden,
          className,
        )}
      />
    );
  },
);
