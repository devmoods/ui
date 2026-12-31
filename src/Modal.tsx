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
import { LuX } from 'react-icons/lu';

import { Backdrop } from './Backdrop';
// Dialog is a Modal too. That is fine, as both only use the other to render.
import { Dialog } from './Dialog';
import { handleHoverEscape } from './hoverEscape';
import { isComposingKey } from './isComposingKey';
import { isEmptyNode } from './isEmptyNode';
import { useModalStack } from './modalStack';
import { OverlayPortal } from './OverlayPortal';
import { ThemeScopeContext } from './themeScopeContext';
import { CloseWatcherParent, useCloseWatcher } from './useCloseWatcher';
import { useKeyboardInset } from './useKeyboardInset';
import {
  PortalPlaceContext,
  usePopupEscape,
  usePortalPlace,
} from './usePortalRoot';
import { type ResponsiveValue, useResponsiveValue } from './useResponsiveValue';
import { type SheetAppearance, useSheetAppearance } from './useSheetAppearance';
import { useSwipeToClose } from './useSwipeToClose';
import { useText } from './useText';
import { useUnloadWarning } from './useUnloadWarning';
import { cx, useForkedRef } from './utils';
import { ViewActiveContext } from './viewActiveContext';

export type { SheetAppearance };

/**
 * `medium` is about half the height of the screen, and `large` nearly all of
 * it.
 */
export type SheetSize = 'medium' | 'large';

// The smallest first.
const sheetSizes: SheetSize[] = ['medium', 'large'];

// Set in Modal.module.scss.
const heightOf = (size: SheetSize) => `var(--sheet-${size})`;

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
  // oxlint-disable-next-line typescript/no-explicit-any -- takes a ref to any element or handle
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
  /**
   * The heights a bottom sheet can have. It opens in the first one. With
   * both, the user drags it up and down between them, or uses the handle,
   * which is then a button. Dragged down from the smallest it closes.
   * Without it, the height fits the content. Only for a sheet.
   */
  sizes?: SheetSize[];
  /**
   * Keep the modal open for now, for example while it saves. A swipe gives a
   * little and springs back. Escape, a click outside and the close button do
   * nothing. The close button still shows, as disabled.
   */
  dismissDisabled?: boolean;
  /**
   * The user has typed something that is not saved. Escape, a click outside,
   * a swipe, Android Back and the close button then ask "Close without
   * saving?" first, and call `onDismiss` only when the user says yes. The
   * browser also warns before the page is reloaded or closed. Your own
   * buttons, like Save, still close the modal at once.
   */
  hasChanges?: boolean;
  /**
   * The look of a bottom sheet. `native` is like in an iOS app. Set it for the
   * whole app with `sheet.appearance` in the theme. Defaults to that, or
   * `default`. A modal in the middle of the screen gets the round corners and
   * the background of it. A drawer gets nothing.
   */
  appearance?: SheetAppearance;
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
  sizes,
  dismissDisabled = false,
  hasChanges,
  appearance,
  ref,
  ...props
}: ModalProps) {
  const canDismiss = !!onDismiss && !dismissDisabled;
  const hideOnInteractOutside =
    !dismissDisabled && (hideOnInteractOutsideProp ?? !!onDismiss);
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
  const looksNative = useSheetAppearance(appearance) === 'native';
  const isNative = looksNative && isSheet;

  // The size the user picked. Each time it opens it has the first size.
  const [pickedSize, setPickedSize] = useState<SheetSize | null>(null);
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setPickedSize(null);
    }
  }
  const size =
    isSheet && sizes?.length
      ? pickedSize && sizes.includes(pickedSize)
        ? pickedSize
        : sizes[0]
      : undefined;
  const ownSizes = sheetSizes.filter((name) => sizes?.includes(name));
  const canResize = size != null && ownSizes.length > 1;
  const t = useText();
  // In a portal, the modal is not inside a ThemeScope in the DOM.
  const themeScope = use(ThemeScopeContext);
  // Where the modal is in the page: inside a native <dialog> or [popover]
  // it goes into that, and keeps the language there.
  const place = usePortalPlace();
  // Escape that closes the modal does not also close a <dialog> around it.
  const escape = usePopupEscape();

  const dialogRef = useRef<HTMLDivElement>(null);
  const stack = useModalStack(isOpen, dialogRef, place.finalFocus);

  // Ask before changes are lost. The question also closes when there is
  // nothing to ask about any more, like when the app saves or closes the modal.
  const [isAsking, setIsAsking] = useState(false);
  const mustAsk = isOpen && canDismiss && !!hasChanges;
  if (isAsking && !mustAsk) {
    setIsAsking(false);
  }

  const requestDismiss = () => {
    if (mustAsk) {
      setIsAsking(true);
    } else {
      onDismiss?.();
    }
  };

  useUnloadWarning(isOpen && !!hasChanges, dialogRef);
  useCloseWatcher(isOpen, dialogRef, canDismiss ? requestDismiss : undefined);

  // A popup inside the modal gets Escape first. Without a dismiss handler
  // prevent the browser from closing the surrounding native dialog.
  useEffect(() => {
    if (!isOpen || canDismiss || !place.found) {
      return;
    }
    const win = place.root?.ownerDocument.defaultView ?? window;
    const nativeDialog = () => dialogRef.current?.closest('dialog[open]');

    const preventDismiss = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        isComposingKey(event)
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
  }, [isOpen, canDismiss, place.root, place.found]);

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
  const isSwipeable = isEdge && (!!onDismiss || canResize);
  const swipe = useSwipeToClose({
    enabled: isSwipeable && isOpen && use(ViewActiveContext) !== false,
    onClose: requestDismiss,
    panelRef: dialogRef,
    overlayRef: backdropRef,
    directions:
      placement === 'left' || placement === 'right' ? [placement] : ['down'],
    // A sheet slides out past the keyboard. A drawer slides out sideways.
    closeInset: isSheet ? keyboardInset.bottom : 0,
    rubberBand: true,
    // With changes it springs back, and then the question comes.
    locked: !canDismiss || mustAsk,
    onLockedClose: mustAsk ? requestDismiss : undefined,
    sizes:
      size != null
        ? {
            heights: ownSizes.map(heightOf),
            current: heightOf(size),
            onChange: (height) =>
              setPickedSize(
                ownSizes.find((name) => heightOf(name) === height)!,
              ),
          }
        : undefined,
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
        <OverlayPortal value={place.root} modalRef={dialogRef}>
          <Ariakit.Dialog
            lang={place.lang}
            data-mode={themeScope?.mode}
            {...props}
            data-dmk-hover-escape=""
            onKeyDown={(event) => {
              props.onKeyDown?.(event);
              if (isOpen) {
                handleHoverEscape(event);
              }
            }}
            {...(hasDescription
              ? { 'aria-describedby': cx(descriptionId, describedBy) }
              : {})}
            ref={forkedRef}
            initialFocus={initialFocusRef}
            open={isOpen}
            onClose={(e) => {
              // Only `isOpen` closes the modal. Without this it closes and opens
              // again when onDismiss keeps it open, and lands on top of a dialog
              // that onDismiss opened.
              e.preventDefault();
              if (dismissDisabled) {
                return;
              }
              escape.onOpenChange(false);
              requestDismiss();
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
            {...stack}
            data-dmk-sheet-size={size}
            hideOnInteractOutside={hideOnInteractOutside}
            hideOnEscape={canDismiss ? escape.hideOnEscape : false}
            className={cx(
              styles.dialog,
              styles.withTitle,
              isSheet && styles.sheet,
              isNative && styles.native,
              looksNative && !isEdge && styles.nativeCard,
              isDrawer && styles.drawer,
              isDrawer && styles[placement],
              keyboardInset.compact && styles.compact,
              themeScope?.className,
              className,
            )}
            style={{
              ...themeScope?.style,
              ['--transition-opacity' as string]: 1,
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
              {isSwipeable && isSheet && !canResize && (
                <div className={styles.handle} aria-hidden="true" />
              )}
              {!isEmptyNode(title) && (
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
                // It keeps its focus, so the keyboard stays in the modal.
                {...(dismissDisabled && {
                  disabled: true,
                  accessibleWhenDisabled: true,
                })}
              >
                {isNative ? <LuX /> : <IoIosClose />}
              </Ariakit.DialogDismiss>

              {/* After the close button, so that one still gets focus first. */}
              {canResize && (
                <button
                  type="button"
                  className={styles.handleButton}
                  aria-label={t('modal.fullHeight')}
                  aria-pressed={size === 'large'}
                  // It is close to the edge, so a mouse that drags it up
                  // leaves the header before the swipe has started.
                  onPointerDown={(event) =>
                    event.currentTarget.setPointerCapture?.(event.pointerId)
                  }
                  onClick={() =>
                    setPickedSize(size === 'large' ? 'medium' : 'large')
                  }
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                      event.preventDefault();
                      setPickedSize(
                        event.key === 'ArrowUp' ? 'large' : 'medium',
                      );
                    }
                  }}
                >
                  <span className={styles.handle} />
                </button>
              )}
            </header>
            <section
              ref={
                isOpen
                  ? isEdge
                    ? watchEdgeContent
                    : watchCenteredContent
                  : undefined
              }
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

      {/* Beside the modal and not in it, so React does not send its events
          through the modal. Also there while closed, so it can fade out.
          Android Back must still know that the question is on top. */}
      {hasChanges !== undefined && (
        <CloseWatcherParent value={dialogRef}>
          <Dialog
            title={t('modal.discardTitle')}
            description={t('modal.discardDescription')}
            confirmLabel={t('modal.discard')}
            cancelLabel={t('modal.keepEditing')}
            sheet={[true, false, false]}
            appearance={appearance}
            isOpen={isAsking}
            onCancel={() => setIsAsking(false)}
            onConfirm={() => {
              // Pressed again while the question fades out.
              if (isAsking) {
                setIsAsking(false);
                onDismiss?.();
              }
            }}
          />
        </CloseWatcherParent>
      )}
    </>
  );
}

// A keyboard can shorten the scroll area after the browser has already
// scrolled to the field. The sticky footer can cover it even then. Move
// only the body of this modal, and leave ordinary scrolling alone.
function watchContent(
  content: HTMLElement | null,
  reveal: (
    content: HTMLElement,
    field: Element,
    footer: Element | null,
  ) => void,
) {
  if (!content?.ownerDocument.defaultView?.visualViewport) {
    return;
  }
  const update = () => {
    const field = content.querySelector(':focus');
    const footer = content.querySelector(`.${styles.footer}`);
    if (field && !footer?.contains(field)) {
      reveal(content, field, footer);
    }
  };
  const observer = new ResizeObserver(update);
  observer.observe(content);
  content.addEventListener('focusin', update);
  return () => {
    observer.disconnect();
    content.removeEventListener('focusin', update);
  };
}

function scrollToField(
  content: HTMLElement,
  field: Element,
  footer: Element | null,
) {
  const rect = field.getBoundingClientRect();
  const body = content.getBoundingClientRect();
  // Include the focus ring, which extends past the field's border.
  const bottom = (footer?.getBoundingClientRect().top ?? body.bottom) - 4;
  if (rect.top < body.top) {
    content.scrollTop += rect.top - body.top;
  } else if (rect.bottom > bottom) {
    content.scrollTop += Math.min(rect.bottom - bottom, rect.top - body.top);
  }
}

const watchEdgeContent = (content: HTMLElement | null) =>
  watchContent(content, scrollToField);

// In the middle of the screen, only the footer needs this. Not while a mouse
// button is down, as the click would then end on something else.
function watchCenteredContent(content: HTMLElement | null) {
  let isPressed = false;
  const press = () => {
    isPressed = true;
  };

  const release = () => {
    isPressed = false;
  };
  const stop = watchContent(content, (body, field, footer) => {
    if (footer && !isPressed) {
      scrollToField(body, field, footer);
    }
  });

  const doc = content?.ownerDocument;
  content?.addEventListener('pointerdown', press, true);
  doc?.addEventListener('pointerup', release, true);
  doc?.addEventListener('pointercancel', release, true);

  return () => {
    stop?.();
    content?.removeEventListener('pointerdown', press, true);
    doc?.removeEventListener('pointerup', release, true);
    doc?.removeEventListener('pointercancel', release, true);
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

/**
 * Open a modal for one item, like a row in a list. `value` is undefined
 * before the first open. Dismissing keeps it until the next open, so the
 * content stays in place while the modal slides out.
 *
 * To start a fresh form on every open, even for the same item, give the
 * form inside the modal `key={editor.contentKey}`.
 */
export function useModalFor<T>() {
  const [state, setState] = useState<{
    isOpen: boolean;
    value: T | undefined;
    contentKey: number;
  }>({ isOpen: false, value: undefined, contentKey: 0 });

  const open = useCallback((value: T) => {
    setState(({ contentKey }) => ({
      isOpen: true,
      value,
      contentKey: contentKey + 1,
    }));
  }, []);

  const dismiss = useCallback(() => {
    setState((current) =>
      current.isOpen ? { ...current, isOpen: false } : current,
    );
  }, []);

  return { ...state, open, dismiss };
}
