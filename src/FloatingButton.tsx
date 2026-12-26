import styles from './FloatingButton.module.scss';

import { type ReactNode } from 'react';

import { Button, type ButtonProps } from './Button';
import { FloatingPlace } from './FloatingPlace';
import { cx, withAs } from './utils';

export interface FloatingButtonProps extends Pick<
  ButtonProps,
  'color' | 'disabled' | 'isPending' | 'style'
> {
  icon: ReactNode;
  /** The name of the button. */
  'aria-label': string;
  /**
   * Shows a small dot, for example when there is a draft. Screen readers do
   * not read it, so say it in `aria-label` too.
   */
  indicator?: boolean;
}

/**
 * The round button for the main action of a page, at the bottom end over the
 * content. Put it last on the page, next to a `FloatingBar` if there is one.
 */
export const FloatingButton = withAs<FloatingButtonProps, 'button'>(
  function FloatingButton({ indicator = false, className, ...props }) {
    return (
      <FloatingPlace side="end">
        <Button
          {...props}
          className={cx(
            styles.button,
            indicator && styles.indicator,
            className,
          )}
        />
      </FloatingPlace>
    );
  },
);
