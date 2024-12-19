import styles from './HamburgerButton.module.scss';

import { type DetailedHTMLProps, type HTMLAttributes } from 'react';

import { cx } from './utils';

export interface HamburgerButtonProps
  extends DetailedHTMLProps<
    HTMLAttributes<HTMLButtonElement>,
    HTMLButtonElement
  > {
  open: boolean;
}

export function HamburgerButton({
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
