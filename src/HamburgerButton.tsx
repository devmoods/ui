import * as React from 'react';

import styles from './HamburgerButton.module.scss';
import { cx } from './utils';

export interface HamburgerButtonProps
  extends React.DetailedHTMLProps<
    React.HTMLAttributes<HTMLButtonElement>,
    HTMLButtonElement
  > {
  open: boolean;
}

function HamburgerButton({
  open = false,
  className,
  ...props
}: HamburgerButtonProps) {
  return (
    <button
      {...props}
      className={cx(styles.hamburgerButton, !!open && styles.open, className)}
    >
      <div />
      <div />
      <div />
      <div />
    </button>
  );
}

export default HamburgerButton;
