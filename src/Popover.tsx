import styles from './Popover.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { isValidElement, useRef, type ReactNode } from 'react';

import { cx } from './utils';

export type PopoverPlacement = Ariakit.PopoverStoreProps['placement'];

export interface PopoverProps {
  content: ReactNode;
  title?: ReactNode;
  children: ReactNode;
  placement?: PopoverPlacement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  arrow?: boolean;
  className?: string;
}

export function Popover({
  content,
  title,
  children,
  placement = 'bottom',
  open,
  onOpenChange,
  arrow = false,
  className,
}: PopoverProps) {
  // Focus goes to the popover itself, not to the first field in it. On a
  // phone, focus in a field opens the keyboard or a picker. Tab moves on
  // into the content.
  const ref = useRef<HTMLDivElement>(null);
  return (
    <Ariakit.PopoverProvider
      placement={placement}
      open={open}
      setOpen={onOpenChange}
    >
      <Ariakit.PopoverDisclosure
        render={
          isValidElement(children) ? children : <button>{children}</button>
        }
      />

      <Ariakit.Popover
        ref={ref}
        initialFocus={ref}
        unmountOnHide
        gutter={8}
        className={cx(styles.popover, className)}
      >
        {arrow && <Ariakit.PopoverArrow className={styles.arrow} />}
        {title && (
          <Ariakit.PopoverHeading className={styles.title}>
            {title}
          </Ariakit.PopoverHeading>
        )}
        {content}
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}
