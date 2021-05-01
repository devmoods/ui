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

function HamburgerButton({ open = false, ...props }: HamburgerButtonProps) {
  return (
    <button
      className={cx(styles.hamburgerButton, !!open && styles.open)}
      {...props}
    >
      <div />
      <div />
      <div />
      <div />
    </button>
  );
}

export default HamburgerButton;
