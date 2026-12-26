import styles from './Popover.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  isValidElement,
  use,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import { handleHoverEscape } from './hoverEscape';
import { OverlayPortal } from './OverlayPortal';
import { ThemeScopeContext } from './themeScopeContext';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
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
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const escape = usePopupEscape();
  const store = Ariakit.usePopoverStore({
    placement,
    open,
    setOpen: (value) => {
      escape.onOpenChange(value);
      onOpenChange?.(value);
    },
  });
  const isOpen = Ariakit.useStoreState(store, 'open');
  // In a portal, the popover is not inside a ThemeScope in the DOM.
  const themeScope = use(ThemeScopeContext);
  const portalRoot = usePortalRoot(store, { inForm: true });
  // Set by a tap that opens the popover, and kept until it closes. A
  // controlled popover can be opened later by something else.
  const openedByTouch = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      openedByTouch.current = false;
    }
  }, [isOpen]);
  // Ariakit reads `current` when the popover opens.
  const [initialFocus] = useState(() => ({
    get current() {
      return openedByTouch.current ? popoverRef.current : null;
    },
  }));

  // Without a title, the button names the popover.
  const generatedId = useId();
  const triggerProps = isValidElement(children)
    ? (children as ReactElement<{ id?: string; 'aria-labelledby'?: string }>)
        .props
    : {};
  const triggerId = triggerProps.id || generatedId;
  // A name from aria-labelledby is not followed twice, so use its ids.
  const hasTitle = title != null && typeof title !== 'boolean' && title !== '';
  const labelledBy = hasTitle
    ? undefined
    : triggerProps['aria-labelledby'] || triggerId;

  return (
    <Ariakit.PopoverProvider store={store}>
      <Ariakit.PopoverDisclosure
        id={triggerId}
        onPointerDown={(e) => {
          // A tap on the button of an open popover closes it.
          openedByTouch.current =
            e.pointerType !== 'mouse' && !store.getState().open;
        }}
        onKeyDown={() => {
          openedByTouch.current = false;
        }}
        render={
          isValidElement(children) ? children : <button>{children}</button>
        }
      />

      <OverlayPortal value={portalRoot.root}>
        <Ariakit.Popover
          ref={popoverRef}
          initialFocus={initialFocus}
          autoFocusOnShow={() => {
            // A field that took focus when it mounted (autoFocus) keeps it.
            const popover = popoverRef.current;
            return !popover?.contains(popover.ownerDocument.activeElement);
          }}
          aria-labelledby={labelledBy}
          // In a portal, so a parent with overflow hidden, like a Panel or a
          // Card, does not cut it off. Inside a Modal or a <dialog> it goes
          // into it, and inside a form it stays in place (see usePortalRoot).
          portal={portalRoot.portal}
          fixed={portalRoot.fixed}
          lang={portalRoot.lang}
          data-dmk-hover-escape=""
          onKeyDown={isOpen ? handleHoverEscape : undefined}
          hideOnEscape={escape.hideOnEscape}
          unmountOnHide
          gutter={8}
          className={cx(styles.popover, themeScope?.className, className)}
          style={themeScope?.style}
        >
          {arrow && <Ariakit.PopoverArrow className={styles.arrow} />}
          {hasTitle && (
            <Ariakit.PopoverHeading className={styles.title}>
              {title}
            </Ariakit.PopoverHeading>
          )}
          <div className={styles.content}>{content}</div>
        </Ariakit.Popover>
      </OverlayPortal>
    </Ariakit.PopoverProvider>
  );
}
