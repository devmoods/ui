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
  useEffect,
  useId,
  useRef,
} from 'react';
import { IoIosClose } from 'react-icons/io';

import { Backdrop } from './Backdrop';
import { modalHoverEscape } from './hoverEscape';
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
  /**
   * A short text under the title, like what the form is for or what
   * happens next. Screen readers read it with the title when the modal
   * opens. It scrolls with the content.
   */
  description?: ReactNode;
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
   * The same as `placement="bottom"`. `placement` wins when both are set.
   */
  sheet?: ResponsiveValue<boolean>;
  /**
   * Where the modal is on the screen. `center` is the default. `bottom` is
   * a bottom sheet, like `sheet`. `left` and `right` are drawers that slide
   * in from that edge of the screen and fill its height. With `onDismiss`
   * they can be swiped toward that edge to close. Responsive, so
   * `['bottom', 'right', 'right']` is a sheet on phones and a drawer from
   * tablets up.
   */
  placement?: ResponsiveValue<'center' | 'bottom' | 'left' | 'right'>;
}

export function Modal({
  title,
  description,
  isOpen = true,
  onDismiss,
  initialFocusRef,
  className,
  style,
  children,
  hideOnInteractOutside: hideOnInteractOutsideProp,
  hideCloseButton = false,
  sheet = false,
  placement: placementProp,
  ref,
  ...props
}: ModalProps) {
  const hideOnInteractOutside = hideOnInteractOutsideProp ?? !!onDismiss;
  const sheetValue = useResponsiveValue(sheet);
  const placementValue = useResponsiveValue(placementProp ?? 'center');
  const placement =
    placementProp != null ? placementValue : sheetValue ? 'bottom' : 'center';
  const isSheet = placement === 'bottom';
  const isDrawer = placement === 'left' || placement === 'right';
  // Sheets and drawers are at the edge of the screen. They stay above the
  // keyboard on a phone, and slide in and out.
  const isEdge = isSheet || isDrawer;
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
  // A popup inside the modal gets Escape first. Without a dismiss handler
  // prevent the browser from closing the surrounding native dialog.
  useEffect(() => {
    if (!isOpen || onDismiss || !place.found) {
      return;
    }
    const win = place.root?.ownerDocument.defaultView ?? window;
    const nativeDialog = () => dialogRef.current?.closest('dialog[open]');

    const preventDismiss = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        event.isComposing ||
        // Safari may only report keyCode 229 at the end of composition.
        // oxlint-disable-next-line typescript/no-deprecated
        event.keyCode === 229
      ) {
        return;
      }
      // Both the portal and the native dialog can open later. A nested
      // native dialog gets its own Escape, even inside this Modal.
      const parent = nativeDialog();
      if (
        parent &&
        event
          .composedPath()
          .find((node) => (node as Element).localName === 'dialog') === parent
      ) {
        event.preventDefault();
      }
    };

    // If a focused control disappears, Escape goes to the body. The
    // browser still sends cancel to the actual top native dialog, even
    // when several dialogs are open in a different order from the DOM.
    const onCancel = (event: Event) => {
      if (event.target === nativeDialog()) {
        event.preventDefault();
      }
    };
    win.addEventListener('keydown', preventDismiss);
    win.addEventListener('cancel', onCancel, true);
    return () => {
      win.removeEventListener('keydown', preventDismiss);
      win.removeEventListener('cancel', onCancel, true);
    };
  }, [isOpen, onDismiss, place.root, place.found]);

  // `description={cond && 'Text'}` gives false. It must not leave an empty
  // description and a gap.
  const hasDescription = !isEmptyNode(description);
  const descriptionId = useId();
  // Ariakit names the description in `aria-describedby`, but the caller's
  // value replaces it, also an empty one. Keep both. Without
  // `description`, leave Ariakit's value alone: ActionSheet has a
  // description of its own.
  const describedBy = props['aria-describedby'];
  const backdropRef = useRef<HTMLDivElement>(null);
  const keyboardInset = useKeyboardInset(isEdge, isOpen);
  const forkedRef = useForkedRef(dialogRef, ref, keyboardInset.ref);
  // Swipe the sheet down, or a drawer toward its edge, to close it. The
  // content takes the swipe only when it can not scroll that way, and only
  // by touch, so a mouse can still select text in it.
  const isSwipeable = isEdge && !!onDismiss;
  const swipe = useSwipeToClose({
    enabled: isSwipeable && isOpen && use(ViewActiveContext) !== false,
    onClose: () => onDismiss?.(),
    panelRef: dialogRef,
    overlayRef: backdropRef,
    directions:
      placement === 'left' || placement === 'right' ? [placement] : ['down'],
    // A sheet slides out past the keyboard. A drawer slides out sideways.
    closeInset: isSheet ? keyboardInset.bottom : 0,
    rubberBand: true,
  });
  // The content takes only touch, so a mouse can select text in it.
  // React also sends events from a modal opened inside this one through
  // this one, though it is in another place in the DOM. A swipe there is
  // for that modal only.
  const startSwipe = (e: PointerEvent<HTMLElement>, touchOnly: boolean) => {
    if (
      (!touchOnly || e.pointerType === 'touch') &&
      e.currentTarget.contains(e.target as Node)
    ) {
      swipe.onPointerDown(e);
    }
  };
  const headerSwipe = {
    ...swipe,
    onPointerDown: (e: PointerEvent<HTMLElement>) => startSwipe(e, false),
  };
  const contentSwipe = {
    ...swipe,
    onPointerDown: (e: PointerEvent<HTMLElement>) => startSwipe(e, true),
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
            onKeyDown={(event) => {
              props.onKeyDown?.(event);
              if (isOpen && event.key === 'Escape' && !event.defaultPrevented) {
                modalHoverEscape.get(event.currentTarget)?.(event.nativeEvent);
              }
            }}
            {...(hasDescription
              ? { 'aria-describedby': cx(descriptionId, describedBy) }
              : {})}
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
              <Backdrop
                ref={backdropRef}
                isOpen={isOpen}
                className={cx(
                  styles.backdrop,
                  isSheet && styles.sheet,
                  isDrawer && styles.drawer,
                )}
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
              isDrawer && styles.drawer,
              isDrawer && styles[placement],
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
              {...(isSwipeable ? headerSwipe : {})}
            >
              {isSwipeable && isSheet && (
                <div className={styles.handle} aria-hidden="true" />
              )}
              {title && (
                <Ariakit.DialogHeading
                  ref={isDrawer && isOpen ? watchTitle : undefined}
                  className={styles.title}
                >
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
              ref={isEdge && isOpen ? watchSheetContent : undefined}
              className={cx(styles.content, styles.withTitle)}
              {...(isSwipeable ? contentSwipe : {})}
            >
              {/* The place of this modal is not for modals inside it. */}
              <PortalPlaceContext value={null}>
                {hasDescription && (
                  <Ariakit.DialogDescription
                    id={descriptionId}
                    render={<div />}
                    // A gap only when content follows. CSS can not tell:
                    // `:last-child` does not see text.
                    className={cx(
                      styles.description,
                      !isEmptyNode(children) && styles.beforeContent,
                    )}
                  >
                    {description}
                  </Ariakit.DialogDescription>
                )}
                {children}
              </PortalPlaceContext>
            </section>
          </Ariakit.Dialog>
        </OverlayPortal>
      )}
    </>
  );
}

function isEmptyNode(node: ReactNode) {
  return node == null || typeof node === 'boolean' || node === '';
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

// A long title in a drawer scrolls. Then it takes focus with Tab, so a
// keyboard can scroll it too. Safari does not focus scroll areas itself.
function watchTitle(title: HTMLElement | null) {
  const win = title?.ownerDocument.defaultView;
  if (!title || !win?.ResizeObserver) {
    return;
  }
  const update = () => {
    if (title.scrollHeight > title.clientHeight) {
      title.setAttribute('tabindex', '0');
    } else {
      title.removeAttribute('tabindex');
    }
  };
  update();
  // A capped title keeps its size when its text changes.
  const resize = new win.ResizeObserver(update);
  const mutations = new win.MutationObserver(update);
  resize.observe(title);
  mutations.observe(title, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  return () => {
    resize.disconnect();
    mutations.disconnect();
    title.removeAttribute('tabindex');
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
