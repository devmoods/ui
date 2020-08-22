import cx from 'classnames';
import React from 'react';

import { forwardRefWithAs } from './utils';
import styles from './VisuallyHidden.module.css';

export const VisuallyHidden = forwardRefWithAs<{}, 'div'>(
  function VisuallyHidden({ as: Component = 'div', className, ...props }, ref) {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(styles.visuallyHidden, className)}
      />
    );
  }
);
