import styles from './Popover.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  isValidElement,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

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
  // Opened by touch, focus goes to the popover itself, not to the first
  // field in it. On a phone, focus in a field opens the keyboard or a
  // picker. Tab moves on into the content. With a keyboard or a mouse,
  // focus goes to the first field, so the focus ring shows and the user
  // can type at once.
  const ref = useRef<HTMLDivElement>(null);
  const [focusPopover, setFocusPopover] = useState(false);

  // Without a title, the button names the popover.
  const generatedId = useId();
  const triggerId =
    (isValidElement(children) &&
      (children as ReactElement<{ id?: string }>).props.id) ||
    generatedId;

  return (
    <Ariakit.PopoverProvider
      placement={placement}
      open={open}
      setOpen={onOpenChange}
    >
      <Ariakit.PopoverDisclosure
        id={triggerId}
        onPointerDown={(e) => setFocusPopover(e.pointerType !== 'mouse')}
        onKeyDown={() => setFocusPopover(false)}
        render={
          isValidElement(children) ? children : <button>{children}</button>
        }
      />

      <Ariakit.Popover
        ref={ref}
        initialFocus={focusPopover ? ref : undefined}
        // A field that took focus when it mounted (autoFocus) keeps it.
        autoFocusOnShow={() =>
          !ref.current?.contains(ref.current.ownerDocument.activeElement)
        }
        aria-labelledby={title ? undefined : triggerId}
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
