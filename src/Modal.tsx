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

import { OverlayPortal } from './OverlayPortal';
import { ThemeScopeContext } from './themeScopeContext';
import { getToastRegions } from './toastRegion';
import { useKeyboardInset } from './useKeyboardInset';
import {
  PortalPlaceContext,
  usePopupEscape,
  usePortalPlace,
} from './usePortalRoot';
import { type ResponsiveValue, useResponsiveValue } from './useResponsiveValue';
import { useSwipeToClose } from './useSwipeToClose';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';
import { ViewActiveContext } from './viewActiveContext';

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
  // Where the modal is in the page: inside a native <dialog> or [popover]
  // it goes into that, and keeps the language there.
  const place = usePortalPlace();
  // Escape that closes the modal does not also close a <dialog> around it.
  const escape = usePopupEscape();

  const dialogRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const keyboardInset = useKeyboardInset(isSheet, isOpen);
  const forkedRef = useForkedRef(dialogRef, ref, keyboardInset.ref);
  // Swipe the sheet down to close it. The content takes the swipe only when
  // it is scrolled to the top, and only by touch, so a mouse can still
  // select text in it.
  const isSwipeable = isSheet && !!onDismiss;
  const swipe = useSwipeToClose({
    enabled: isSwipeable && isOpen && use(ViewActiveContext) !== false,
    onClose: () => onDismiss?.(),
    panelRef: dialogRef,
    overlayRef: backdropRef,
    directions: ['down'],
    closeInset: keyboardInset.bottom,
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
      {place.needsMarker && <template ref={place.marker} />}
      {place.found && (
        <OverlayPortal value={place.root}>
          <Ariakit.Dialog
            lang={place.lang}
            data-mode={themeScope?.mode}
            {...props}
            ref={forkedRef}
            initialFocus={initialFocusRef}
            finalFocus={place.finalFocus}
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
            // useHotkeys waits while it is open.
            data-dmk-modal=""
            // A toast shown while the modal is open can be read and clicked.
            getPersistentElements={() => getToastRegions(dialogRef.current)}
            hideOnInteractOutside={hideOnInteractOutside}
            hideOnEscape={onDismiss ? escape.hideOnEscape : false}
            className={cx(
              styles.dialog,
              styles.withTitle,
              isSheet && styles.sheet,
              keyboardInset.compact && styles.compact,
              themeScope?.className,
              className,
            )}
            style={{
              ...themeScope?.style,
              ['--transition-opacity' as any]: 1,
              ...keyboardInset.style,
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
              ref={isSheet && isOpen ? watchSheetContent : undefined}
              className={cx(styles.content, styles.withTitle)}
              {...(isSwipeable ? contentSwipe : {})}
            >
              {/* The place of this modal is not for modals inside it. */}
              <PortalPlaceContext value={null}>{children}</PortalPlaceContext>
            </section>
          </Ariakit.Dialog>
        </OverlayPortal>
      )}
    </>
  );
}

// A keyboard can shorten the scroll area after the browser has already
// scrolled to the field. The sticky footer can cover it even then. Move
// only this sheet's body, and leave ordinary scrolling alone.
function watchSheetContent(content: HTMLElement | null) {
  if (!content?.ownerDocument.defaultView?.visualViewport) {
    return;
  }
  const reveal = () => {
    const field = content.querySelector(':focus');
    const footer = content.querySelector(`.${styles.footer}`);
    if (!field || footer?.contains(field)) {
      return;
    }
    const rect = field.getBoundingClientRect();
    const body = content.getBoundingClientRect();
    // Include the focus ring, which extends past the field's border.
    const bottom = (footer?.getBoundingClientRect().top ?? body.bottom) - 4;
    if (rect.top < body.top) {
      content.scrollTop += rect.top - body.top;
    } else if (rect.bottom > bottom) {
      content.scrollTop += Math.min(rect.bottom - bottom, rect.top - body.top);
    }
  };
  const observer = new ResizeObserver(reveal);
  observer.observe(content);
  content.addEventListener('focusin', reveal);
  return () => {
    observer.disconnect();
    content.removeEventListener('focusin', reveal);
  };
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
