import styles from './VisuallyHidden.module.scss';

import { cx, withAs } from './utils';

export interface VisuallyHiddenProps {}

export const VisuallyHidden = withAs<VisuallyHiddenProps, 'div'>(
  function VisuallyHidden({ as: Component = 'div', className, ref, ...props }) {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(styles.visuallyHidden, className)}
      />
    );
  },
);
