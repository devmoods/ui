import * as React from 'react';

import { cx, forwardRefWithAs } from './utils';
import styles from './VisuallyHidden.module.scss';

export interface VisuallyHiddenProps {}

export const VisuallyHidden = forwardRefWithAs<VisuallyHiddenProps, 'div'>(
  function VisuallyHidden({ as: Component = 'div', className, ...props }, ref) {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(styles.visuallyHidden, className)}
      />
    );
  },
);
