import styles from './Modal.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type ComponentProps,
  type ReactNode,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
  use,
  useState,
  useCallback,
  useRef,
} from 'react';
import { IoIosClose } from 'react-icons/io';

import { useClientOnly } from './ClientOnly';
import { ThemeScopeContext } from './themeScopeContext';
import { portalRootOf, usePopupEscape } from './usePortalRoot';
import { type ResponsiveValue, useResponsiveValue } from './useResponsiveValue';
import { useSwipeToClose } from './useSwipeToClose';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';

// Other props, like `aria-label` for a modal without `title`, go to the
// dialog element.
export interface ModalProps extends Omit<ComponentProps<'div'>, 'title'> {
  children?: ReactNode;
  /**
   * The heading, and the name screen readers say for the modal. Without it,
   * pass `aria-label`, or `aria-labelledby` with the id of a heading in the
   * content.
   */
  title?: ReactNode;
  isOpen?: boolean;
  onDismiss?: () => void;
  className?: string;
  style?: CSSProperties;
  initialFocusRef?: RefObject<any>;
  hideOnInteractOutside?: boolean;
  /**
   * Hide the close button in the corner, while Escape and a click outside
   * still call `onDismiss`. Use it when the modal has its own buttons.
   */
  hideCloseButton?: boolean;
  /**
   * Slide up from the bottom of the screen, as a bottom sheet. It can be
   * swiped down to close when `onDismiss` is set. Responsive, so
   * `[true, false, false]` is a sheet on phones and centered from tablets up.
   */
  sheet?: ResponsiveValue<boolean>;
}

export function Modal({
  title,
  isOpen = true,
  onDismiss,
  initialFocusRef,
  className,
  style,
  children,
  hideOnInteractOutside: hideOnInteractOutsideProp,
  hideCloseButton = false,
  sheet = false,
  ref,
  ...props
}: ModalProps) {
  const hideOnInteractOutside = hideOnInteractOutsideProp ?? !!onDismiss;
  const isSheet = useResponsiveValue(sheet);
  const hasCloseButton = !!onDismiss && !hideCloseButton;
  const t = useText();
  // In a portal, the modal is not inside a ThemeScope in the DOM.
  const themeScope = use(ThemeScopeContext);
  // Where the modal is in the page. A portal on the body would be behind a
  // native <dialog> or [popover] the modal is in, and inert, so it goes
  // into that. It keeps the language there too. To find it, an empty
  // <template> is there for one render in the browser, before the page is
  // drawn. It is gone after, so `:last-child` and the like in the page do
  // not change. Ariakit makes the portal also when the modal is closed, so
  // the modal is rendered when the place is known. Its portal is then made
  // in the right place, and never moved.
  // The element the template was in stays while the modal is mounted. The
  // place is found from it on each render, so a new `lang` is followed.
  const portalContext = use(Ariakit.PortalContext);
  const isClient = useClientOnly();
  const [parent, setParent] = useState<Element | null>(null);
  const place = parent ? portalRootOf(parent, portalContext) : null;
  // Escape that closes the modal does not also close a <dialog> around it.
  const escape = usePopupEscape();

  const dialogRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const forkedRef = useForkedRef(dialogRef, ref);
  // Swipe the sheet down to close it. The content takes the swipe only when
  // it is scrolled to the top, and only by touch, so a mouse can still
  // select text in it.
  const isSwipeable = isSheet && !!onDismiss;
  const swipe = useSwipeToClose({
    enabled: isSwipeable && isOpen,
    onClose: () => onDismiss?.(),
    panelRef: dialogRef,
    overlayRef: backdropRef,
    directions: ['down'],
    rubberBand: true,
  });
  const contentSwipe = {
    ...swipe,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch') {
        swipe.onPointerDown(e);
      }
    },
  };

  return (
    <>
      {isClient && !parent && (
        <template
          ref={(element) => {
            if (element) {
              // In the light DOM of a web component, the slot it is shown
              // in leads to a <dialog> in the shadow root.
              setParent(
                element.assignedSlot ??
                  element.parentElement ??
                  element.ownerDocument.documentElement,
              );
            }
          }}
        />
      )}
      {place && (
        <Ariakit.PortalContext value={place.root}>
          <Ariakit.Dialog
            lang={place.lang}
            {...props}
            ref={forkedRef}
            initialFocus={initialFocusRef}
            open={isOpen}
            onClose={(e) => {
              // Only `isOpen` closes the modal. Without this it closes and opens
              // again when onDismiss keeps it open, and lands on top of a dialog
              // that onDismiss opened.
              e.preventDefault();
              escape.onOpenChange(false);
              onDismiss?.();
            }}
            backdrop={
              <div
                ref={backdropRef}
                className={cx(styles.backdrop, isSheet && styles.sheet)}
              />
            }
            modal
            hideOnInteractOutside={hideOnInteractOutside}
            hideOnEscape={onDismiss ? escape.hideOnEscape : false}
            className={cx(
              styles.dialog,
              styles.withTitle,
              isSheet && styles.sheet,
              themeScope?.className,
              className,
            )}
            style={{
              ...themeScope?.style,
              ['--transition-opacity' as any]: 1,
              ...style,
            }}
          >
            <header
              className={cx(
                styles.header,
                styles.withTitle,
                hasCloseButton && styles.hasCloseButton,
              )}
              {...(isSwipeable ? swipe : {})}
            >
              {isSwipeable && (
                <div className={styles.handle} aria-hidden="true" />
              )}
              {title && (
                <Ariakit.DialogHeading className={styles.title}>
                  {title}
                </Ariakit.DialogHeading>
              )}

              <Ariakit.DialogDismiss
                aria-label={t('close')}
                className={styles.closeButton}
                style={{ display: hasCloseButton ? undefined : 'none' }}
              >
                <IoIosClose />
              </Ariakit.DialogDismiss>
            </header>
            <section
              className={cx(styles.content, styles.withTitle)}
              {...(isSwipeable ? contentSwipe : {})}
            >
              {children}
            </section>
          </Ariakit.Dialog>
        </Ariakit.PortalContext>
      )}
    </>
  );
}

const ModalFooter = ({ children }: { children: ReactNode }) => {
  return <footer className={styles.footer}>{children}</footer>;
};

Modal.Footer = ModalFooter;

export function useModalState(initialOpen = false) {
  const [open, setOpen] = useState(initialOpen);
  return [
    () => setOpen((prevOpen) => !prevOpen),
    {
      isOpen: open,
      onDismiss: () => setOpen(false),
    },
  ] as const;
}

export function useModal(initialValue: boolean = false) {
  const [isOpen, setIsOpen] = useState(initialValue);

  const open = useCallback(() => setIsOpen(true), []);
  const dismiss = useCallback(() => setIsOpen(false), []);

  return { isOpen, open, dismiss };
}
