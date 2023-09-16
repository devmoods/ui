import * as React from 'react';

import styles from './Loader.module.scss';
import { cx, forwardRefWithAs } from './utils';

export interface LoaderProps {
  delay?: number;
  inline?: boolean;
}

export const Loader = forwardRefWithAs<LoaderProps, 'div'>(function Loader(
  { as: Component = 'div', delay = 0, inline = false, ...props },
  ref,
) {
  return (
    <Component
      ref={ref}
      role="alert"
      aria-busy
      aria-label="Loading"
      {...props}
      className={cx(styles.root, props.className, !inline && styles.container)}
      style={{ ...props.style, ['--loader-delay' as any]: `${delay}ms` }}
    />
  );
});
