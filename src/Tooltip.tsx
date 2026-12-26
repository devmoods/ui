import styles from './Tooltip.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  isValidElement,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type SyntheticEvent,
  use,
  useEffect,
  useRef,
} from 'react';

import { OverlayPortal } from './OverlayPortal';
import { ThemeScopeContext } from './themeScopeContext';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
import { cx } from './utils';

// Touch screens have no hover. A long press on a button or link shows the
// tooltip, and a tap does it on anything else.
const HOVER_DELAY = 400;
const LONG_PRESS_DELAY = 500;
const TOUCH_HIDE_DELAY = 2000;
const MOVE_TOLERANCE = 10;
// The browser sends the click from a tap a little after the finger goes up.
// A long press only swallows a click that comes this soon.
const CLICK_AFTER_RELEASE = 1000;
const INTERACTIVE_SELECTOR =
  'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [data-sortable]';

export interface TooltipProps {
  title?: ReactNode;
  children?: ReactNode;
}

export function Tooltip({ title, children }: TooltipProps) {
  // Without a title there is nothing to show. The child is still rendered
  // the same way, so it keeps its state when a title comes later.
  const hasTitle = title != null && title !== false && title !== '';
  const escape = usePopupEscape();
  const store = Ariakit.useTooltipStore({
    timeout: HOVER_DELAY,
    setOpen: (open) => {
      escape.onOpenChange(open);
      if (!open) {
        clearTimeout(hideTimer.current);
        removeOutsideListener.current?.();
        removeOutsideListener.current = undefined;
      }
    },
  });
  // In a portal, the tooltip is not inside a ThemeScope in the DOM.
  const themeScope = use(ThemeScopeContext);
  const portalRoot = usePortalRoot(store);

  // After a touch, the browser also sends mouse events. They must not show
  // the tooltip as if it was hovered.
  const lastPointerType = useRef('mouse');
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const releaseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const removeOutsideListener = useRef<() => void>(undefined);
  const shownByLongPress = useRef(false);
  // One hover over a disabled anchor, from the first move until the
  // pointer leaves. It has the timer while it waits to show.
  const disabledHover = useRef<{
    timer?: ReturnType<typeof setTimeout>;
  } | null>(null);
  const endDisabledHover = () => {
    clearTimeout(disabledHover.current?.timer);
    disabledHover.current = null;
  };

  const hide = () => {
    clearTimeout(hideTimer.current);
    removeOutsideListener.current?.();
    removeOutsideListener.current = undefined;
    store.hide();
  };

  useEffect(
    () => () => {
      clearTimeout(longPressTimer.current);
      clearTimeout(hideTimer.current);
      clearTimeout(releaseTimer.current);
      clearTimeout(disabledHover.current?.timer);
      removeOutsideListener.current?.();
    },
    [],
  );

  const cancelLongPress = () => {
    press.current = null;
    clearTimeout(longPressTimer.current);
  };

  // Removing the title also cancels a press still waiting to show it.
  useEffect(() => {
    if (!hasTitle) {
      cancelLongPress();
      endDisabledHover();
      hide();
    }
  }, [hasTitle]); // eslint-disable-line react-hooks/exhaustive-deps

  // Shows the tooltip after a touch. It hides on a tap somewhere else, or
  // by itself after a while.
  const showByTouch = (anchor: HTMLElement) => {
    store.show();
    removeOutsideListener.current?.();
    const onPointerDownOutside = (event: globalThis.PointerEvent) => {
      if (!anchor.contains(event.target as Node)) {
        hide();
      }
    };
    document.addEventListener('pointerdown', onPointerDownOutside, true);
    removeOutsideListener.current = () =>
      document.removeEventListener('pointerdown', onPointerDownOutside, true);
  };

  const hideLater = () => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(hide, TOUCH_HIDE_DELAY);
  };

  const isOtherPointer = (id: number) =>
    press.current != null &&
    press.current.id > 0 &&
    id > 0 &&
    press.current.id !== id;

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    // Ignore additional fingers while tracking an active touch press.
    if (e.pointerType === 'touch' && isOtherPointer(e.pointerId)) {
      return;
    }
    lastPointerType.current = e.pointerType;
    // A new press starts over, also with a mouse. A long press before it may
    // not have been followed by a click.
    shownByLongPress.current = false;
    clearTimeout(releaseTimer.current);
    if (!hasTitle || e.pointerType !== 'touch') {
      return;
    }
    const anchor = e.currentTarget;
    // React sends events from a portal, like an open list, through the
    // anchor. They are not on the anchor, so they are left alone.
    if (!anchor.contains(e.target as Node)) {
      return;
    }
    // The anchor can also be a wrapper around a button. What was pressed
    // then counts.
    if (!(e.target as Element).closest(INTERACTIVE_SELECTOR)) {
      if (store.getState().open) {
        hide();
      } else {
        showByTouch(anchor);
        hideLater();
      }
      return;
    }

    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => {
      shownByLongPress.current = true;
      showByTouch(anchor);
    }, LONG_PRESS_DELAY);
  };

  // React sends no mouse events to a disabled button, so Ariakit does not
  // see the hover. Pointer events still come, so the tooltip shows from
  // them, after the same delay. Once per hover: after Escape it stays
  // closed until the pointer comes back. Ariakit hides it when the mouse
  // leaves, and keeps it while the mouse is on the tooltip.
  const onPointerLeave = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse') {
      endDisabledHover();
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    lastPointerType.current = e.pointerType;
    const anchor = e.currentTarget;
    if (
      hasTitle &&
      e.pointerType === 'mouse' &&
      anchor.matches(':disabled') &&
      !disabledHover.current &&
      !store.getState().open
    ) {
      const hover: { timer?: ReturnType<typeof setTimeout> } = {};
      hover.timer = setTimeout(() => {
        hover.timer = undefined;
        // An anchor that is enabled now shows by Ariakit's own hover.
        if (anchor.isConnected && anchor.matches(':disabled')) {
          store.show();
        }
      }, HOVER_DELAY);
      disabledHover.current = hover;
    }
    const start = press.current;
    if (
      start &&
      !isOtherPointer(e.pointerId) &&
      Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOLERANCE
    ) {
      cancelLongPress();
    }
  };

  // Also on a cancel. Phones often cancel the pointer on a long press.
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    if (isOtherPointer(e.pointerId)) {
      return;
    }
    cancelLongPress();
    if (shownByLongPress.current) {
      hideLater();
      // The browser may not send a click after a long press. Do not wait
      // for one forever, or a later click is swallowed.
      clearTimeout(releaseTimer.current);
      releaseTimer.current = setTimeout(() => {
        shownByLongPress.current = false;
      }, CLICK_AFTER_RELEASE);
    }
  };

  // A long press shows the tooltip. It should not also press the button.
  // Clicks from the keyboard (detail 0) always go through.
  const onClickCapture = (e: MouseEvent<HTMLElement>) => {
    if (
      shownByLongPress.current &&
      e.detail !== 0 &&
      e.currentTarget.contains(e.target as Node)
    ) {
      shownByLongPress.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Stop the browser menu that a long press opens on links.
  const onContextMenu = (e: MouseEvent<HTMLElement>) => {
    if (press.current || shownByLongPress.current) {
      e.preventDefault();
    }
  };

  return (
    <>
      <Ariakit.TooltipAnchor
        store={store}
        className={styles.anchor}
        render={isValidElement(children) ? children : <span>{children}</span>}
        showOnHover={() => hasTitle && lastPointerType.current !== 'touch'}
        // Ariakit also opens on keyboard focus. With no title, it must not:
        // an open tooltip closes the others and skips the delay of the next.
        onFocusVisible={(e: SyntheticEvent) => {
          if (!hasTitle) {
            e.preventDefault();
          }
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        onContextMenu={onContextMenu}
      />

      {/* Inside a Modal or a <dialog> it goes into it (see usePortalRoot). */}
      {hasTitle && (
        <OverlayPortal value={portalRoot.root}>
          <Ariakit.Tooltip
            store={store}
            unmountOnHide
            portal={portalRoot.portal}
            fixed={portalRoot.fixed}
            lang={portalRoot.lang}
            hideOnEscape={escape.hideOnEscape}
            className={cx(styles.tooltip, themeScope?.className)}
            style={themeScope?.style}
          >
            {title}
          </Ariakit.Tooltip>
        </OverlayPortal>
      )}
    </>
  );
}
