import styles from './HamburgerButton.module.scss';

import { type ButtonHTMLAttributes, type DetailedHTMLProps } from 'react';

import { useText } from './useText';
import { cx } from './utils';

export interface HamburgerButtonProps extends DetailedHTMLProps<
  ButtonHTMLAttributes<HTMLButtonElement>,
  HTMLButtonElement
> {
  open: boolean;
}

export function HamburgerButton({
  open = false,
  className,
  ...props
}: HamburgerButtonProps) {
  const t = useText();
  return (
    <button
      type="button"
      // A name and state for screen readers. Your own props win.
      aria-label={props['aria-labelledby'] ? undefined : t('sidebar.menu')}
      aria-expanded={open}
      {...props}
      className={cx(styles.root, className)}
      data-open={open}
    >
      {/* Only phrasing content, like <span>, is allowed in a <button>. */}
      <span className={styles.hamburgerButton}>
        <span />
        <span />
        <span />
        <span />
      </span>
    </button>
  );
}
