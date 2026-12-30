import styles from './Toast.module.scss';

import {
  type ReactNode,
  type TransitionEvent,
  useReducer,
  useCallback,
  useEffect,
  useState,
  use,
  useRef,
} from 'react';
import { createPortal } from 'react-dom';

import { Alert, type AlertIntent, type AlertProps } from './Alert';
import { Button } from './Button';
import { useTokens } from './theme';
import {
  showOnTop,
  TOAST_REGION,
  toastRegionListeners,
  topModalDialog,
} from './toastRegion';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSwipeToClose } from './useSwipeToClose';
import { useTimeout } from './useTimeout';
import { createNamedContext } from './utils';
import { ViewActiveContext } from './viewActiveContext';

export interface ToastAction {
  label: ReactNode;
  onClick: () => void;
}

interface ToastOptions {
  title: ReactNode;
  /** Text under the title. Leave it out for a short toast, like "Saved". */
  description?: ReactNode;
  /**
   * How long the toast shows, in ms. The default is the `duration` of the
   * `ToastProvider`, or else 10000. `Infinity` keeps it until the user closes
   * it, or until five newer toasts have come.
   */
  duration?: number;
  intent?: AlertProps['intent'];
  /** A button in the toast, like "Undo". The toast closes when it is clicked. */
  action?: ToastAction;
}

const DEFAULT_DURATION = 10000;

type ToastContextValue = (toast: ToastOptions) => void;

const ToastContext = createNamedContext<ToastContextValue | null>(
  'ToastContext',
  null,
);

type ToastState = ToastOptions & { _id: number };

type ToastActions =
  | { type: 'ADD'; payload: ToastState }
  | { type: 'REMOVE'; payload: number };

function reducer(state: ToastState[], action: ToastActions) {
  if (action.type === 'ADD') {
    return [...state, action.payload].slice(-5);
  }
  return state.filter((toast) => toast._id !== action.payload);
}

// The element the toasts are in. It has a live region that is always
// there, so screen readers read the toasts that are added to it.
//
// It is in the top layer, as a `popover="manual"`, so it is above a Modal
// and a [popover]. Modals keep it usable (see toastRegion.ts). A native
// <dialog> opened with showModal() makes the rest of the page inert, also
// the top layer, so while one is open the region is moved into it. It is
// shown again when a toast is added, so it is on top of what opened since.
//
// The region is made here, not by React, so it can be moved. The toasts
// are rendered into it with a portal. Its home is where the provider is,
// so it keeps the language and theme there.
function useToastRegion() {
  const homeRef = useRef<HTMLDivElement>(null);
  const [region, setRegion] = useState<HTMLDivElement | null>(null);
  const placeRef = useRef(() => {});

  useSafeLayoutEffect(() => {
    const home = homeRef.current!;
    const doc = home.ownerDocument;
    const element = doc.createElement('div');
    element.setAttribute(TOAST_REGION, '');
    element.setAttribute('popover', 'manual');
    element.className = styles.region;
    // Also before it is shown, and where popovers are not known. Inline, as
    // the browser hides a popover that is not open.
    element.style.display = 'block';

    // A dialog the region is in can be removed from the page while open.
    const observer = new MutationObserver(() => {
      if (!element.isConnected) {
        place();
      }
    });
    const place = () => {
      const target = topModalDialog(doc) ?? home;
      if (element.parentNode !== target) {
        target.append(element);
        toastRegionListeners.forEach((sync) => sync());
      }
      if (target === home) {
        observer.disconnect();
      } else {
        observer.observe(doc.documentElement, {
          childList: true,
          subtree: true,
        });
      }
      showOnTop(element);
    };

    // A <dialog> that opens or closes. The region itself is not one, and
    // also sends toggle when it is shown.
    const onToggle = (event: Event) => {
      if (
        event.target instanceof Element &&
        event.target.localName === 'dialog'
      ) {
        place();
      }
    };
    placeRef.current = place;
    place();
    setRegion(element);
    doc.addEventListener('toggle', onToggle, true);
    doc.addEventListener('close', onToggle, true);
    return () => {
      doc.removeEventListener('toggle', onToggle, true);
      doc.removeEventListener('close', onToggle, true);
      observer.disconnect();
      placeRef.current = () => {};
      element.remove();
      toastRegionListeners.forEach((sync) => sync());
    };
  }, []);

  const place = useCallback(() => placeRef.current(), []);
  return { homeRef, region, place };
}

export interface ToastProviderProps {
  children: ReactNode;
  /**
   * How long toasts show, in ms: one number for all, or a number for each
   * `intent`, like `{ success: 4000, error: 8000 }`. What is left out is
   * 10000. A toast with an `action` shows for at least 10000, so the user has
   * time to reach the button. The `duration` of a toast wins.
   */
  duration?: number | Partial<Record<AlertIntent, number>>;
}

// How long a toast without its own `duration` shows.
function getDefaultDuration(
  { intent, action }: ToastOptions,
  duration: ToastProviderProps['duration'],
) {
  const forIntent =
    (typeof duration === 'number'
      ? duration
      : duration?.[intent || 'success']) ?? DEFAULT_DURATION;

  return action ? Math.max(forIntent, DEFAULT_DURATION) : forIntent;
}

export function ToastProvider({ children, duration }: ToastProviderProps) {
  const [state, dispatch] = useReducer(reducer, []);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const { homeRef, region, place } = useToastRegion();

  const nextId = useRef(0);

  const addToast = useCallback(
    (toast: ToastOptions) => {
      // Into the native <dialog> that is open, and on top, before the toast
      // is added, so screen readers read it.
      place();
      nextId.current += 1;
      dispatch({ type: 'ADD', payload: { ...toast, _id: nextId.current } });
    },
    [place],
  );

  const removeToast = (toastId: number) => {
    dispatch({ type: 'REMOVE', payload: toastId });
    setHeights((prev) => {
      const next = { ...prev };
      delete next[toastId];
      return next;
    });
  };

  // Drop heights of toasts evicted by the 5-toast cap so the map does not grow.
  useEffect(() => {
    const activeIds = new Set(state.map((toast) => toast._id));
    setHeights((prev) => {
      const stale = Object.keys(prev).filter(
        (key) => !activeIds.has(Number(key)),
      );
      if (stale.length === 0) {
        return prev;
      }
      const next = { ...prev };

      for (const key of stale) {
        delete next[Number(key)];
      }
      return next;
    });
  }, [state]);

  const getOffsetY = (index: number) => {
    let offset = 0;

    for (let i = 0; i < index; i++) {
      const toastId = state[i]._id;
      offset += (heights[toastId] || 0) + 8; // 8px gap between toasts
    }
    return offset;
  };

  // Stable, so a toast measures only when it mounts or changes size, not on
  // every render.
  const handleToastHeight = useCallback((toastId: number, height: number) => {
    setHeights((prev) =>
      prev[toastId] === height ? prev : { ...prev, [toastId]: height },
    );
  }, []);

  return (
    <ToastContext.Provider value={addToast}>
      {children}

      <div ref={homeRef} style={{ display: 'contents' }} />
      {region &&
        use(ViewActiveContext) !== false &&
        createPortal(
          // The live region is inside the region, not the region itself. A
          // popup opened from a toast, like a DropdownMenu, goes into the
          // closest [popover], which is the region. There it is next to the
          // live region, so it is not read out as a new toast, and it takes
          // clicks (see .region in the styles).
          <div
            className={styles.live}
            aria-live="polite"
            aria-relevant="additions text"
          >
            {state.map((toast, index) => (
              <div
                key={toast._id}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  transform: `translateY(${getOffsetY(index)}px)`,
                  transition: 'transform 200ms ease-out',
                }}
              >
                {/* The toast first, so extra fields on it can not replace the
                  provider's own props. */}
                <ToastWithRef
                  {...toast}
                  duration={
                    toast.duration ?? getDefaultDuration(toast, duration)
                  }
                  onClose={() => removeToast(toast._id)}
                  toastId={toast._id}
                  onHeight={handleToastHeight}
                />
              </div>
            ))}
          </div>,
          region,
        )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = use(ToastContext);
  if (context == null) {
    throw new Error(
      'useToast() was called outside of <ToastProvider>. Wrap your app (or ' +
        'the part that shows toasts) in <ToastProvider> from @devmoods/ui.',
    );
  }
  return context;
}

export interface ToastProps extends ToastOptions {
  onClose: () => void;
}

export function Toast({
  title,
  description,
  intent,
  duration,
  action,
  onClose,
}: ToastProps) {
  const tokens = useTokens();
  const [isExiting, setIsExiting] = useState(false);

  // The toast stays while the user reads or touches it: on mouse hover, while
  // a finger is on it, and while it has keyboard focus.
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  // The fingers on the toast. It stays until the last one is lifted.
  const pressedPointers = useRef(new Set<number>());
  const press = (pointerId: number) => {
    pressedPointers.current.add(pointerId);
    setIsPressed(true);
  };

  const release = (pointerId: number) => {
    pressedPointers.current.delete(pointerId);
    setIsPressed(pressedPointers.current.size > 0);
  };
  const isPaused = isHovered || isPressed || hasFocus;

  // A finger or mouse can be lifted outside the toast, and then the toast
  // gets no pointerup. Listen on the window too, so it does not stay forever.
  // Capture, so a handler that stops the event on the page can not hide it.
  useEffect(() => {
    if (!isPressed) {
      return;
    }
    const onRelease = (e: PointerEvent) => release(e.pointerId);
    window.addEventListener('pointerup', onRelease, true);
    window.addEventListener('pointercancel', onRelease, true);
    return () => {
      window.removeEventListener('pointerup', onRelease, true);
      window.removeEventListener('pointercancel', onRelease, true);
    };
  }, [isPressed]);

  useTimeout(
    () => {
      setIsExiting(true);
    },
    isPaused ? null : (duration ?? DEFAULT_DURATION),
  );

  // Closes once, when the fade out ends. The browser drops a transition
  // when the toast region moves into or out of a <dialog>, or is shown again
  // on top, and then no transitionend comes. So it also closes a little
  // after the fade should have ended.
  const closedRef = useRef(false);
  const closeOnce = () => {
    if (!closedRef.current) {
      closedRef.current = true;
      returnFocus();
      onClose();
    }
  };

  // Where focus was before it came into the toast. When the toast goes
  // with focus in it, like after Undo from the keyboard, focus goes back
  // there and not to the body.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const returnFocus = () => {
    const toast = swipeRef.current;
    const target = returnFocusRef.current;
    if (
      toast?.contains(toast.ownerDocument.activeElement) &&
      target?.isConnected
    ) {
      target.focus();
    }
  };

  // Also when the provider removes the toast at once, like the oldest when
  // a sixth comes. A layout cleanup runs while the toast is still in the
  // page, so it can still tell that focus is in it.
  useSafeLayoutEffect(
    () => () => returnFocus(),
    [], // eslint-disable-line react-hooks/exhaustive-deps -- reads refs
  );

  // The action runs once. During the fade out the toast takes no clicks,
  // but keys still reach the button.
  const actedRef = useRef(false);
  const handleTransitionEnd = (event: TransitionEvent<HTMLDivElement>) => {
    if (
      isExiting &&
      event.target === event.currentTarget &&
      (!event.propertyName || event.propertyName === 'opacity')
    ) {
      closeOnce();
    }
  };
  useTimeout(closeOnce, isExiting ? 500 : null);

  // Swipe sideways or up to dismiss. It is on its own element, as the swipe
  // resets inline styles that the fade out below relies on.
  const swipeRef = useRef<HTMLDivElement>(null);
  const [parked, setParked] = useState(false);
  const swipe = useSwipeToClose({
    enabled: !isExiting,
    onClose: closeOnce,
    onParkedChange: setParked,
    panelRef: swipeRef,
    overlayRef: swipeRef,
    directions: ['left', 'right', 'up'],
  });

  return (
    <div
      style={{
        opacity: isExiting ? 0 : 1,
        transition: 'opacity 200ms ease-out',
        // The region around it takes no clicks, so the page under it gets
        // them. The toast does, until it fades out.
        pointerEvents: isExiting ? 'none' : 'auto',
      }}
      onTransitionEnd={handleTransitionEnd}
    >
      <div
        ref={swipeRef}
        inert={parked}
        style={{
          // The shadow is here and not on the fading element, so a border
          // drawn with it moves with the finger.
          boxShadow: tokens.shadows.elevation1.valueOf(),
          borderRadius: tokens.borderRadius.m,
          touchAction: 'none',
          transition: 'transform 200ms ease-out, opacity 200ms ease-out',
        }}
        // Only a mouse hovers. After a tap the browser also sends
        // mouseenter, and no mouseleave until the next tap somewhere else.
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') {
            setIsHovered(true);
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            setIsHovered(false);
          }
        }}
        onFocus={(e) => {
          setHasFocus(true);
          const from = e.relatedTarget;
          if (from instanceof HTMLElement && !e.currentTarget.contains(from)) {
            returnFocusRef.current = from;
          }
        }}
        onBlur={() => setHasFocus(false)}
        onPointerDown={(e) => {
          press(e.pointerId);
          swipe.onPointerDown(e);
        }}
        onPointerMove={swipe.onPointerMove}
        onPointerUp={(e) => {
          release(e.pointerId);
          swipe.onPointerUp(e);
        }}
        onPointerCancel={(e) => {
          release(e.pointerId);
          swipe.onPointerCancel(e);
        }}
        onClickCapture={swipe.onClickCapture}
      >
        <Alert
          title={title}
          intent={intent || 'success'}
          onClose={() => setIsExiting(true)}
        >
          {description}
          {action && (
            <div className={styles.action}>
              <Button
                variant="outlined"
                size="s"
                onClick={() => {
                  if (actedRef.current) {
                    return;
                  }
                  actedRef.current = true;
                  // First, so the toast closes also when the action throws.
                  setIsExiting(true);
                  action.onClick();
                }}
              >
                {action.label}
              </Button>
            </div>
          )}
        </Alert>
      </div>
    </div>
  );
}

// Measures the toast, so the toasts below it can be moved down. It measures
// once when it mounts, and again when its size changes, for example when the
// text wraps on a smaller screen.
function ToastWithRef({
  toastId,
  onHeight,
  ...toastProps
}: ToastProps & {
  toastId: number;
  onHeight: (toastId: number, height: number) => void;
}) {
  const ref = useCallback(
    // React 19 calls the cleanup below instead of calling this with null.
    (node: HTMLDivElement) => {
      const measure = () =>
        onHeight(toastId, node.getBoundingClientRect().height);
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      return () => observer.disconnect();
    },
    [toastId, onHeight],
  );

  return (
    <div ref={ref}>
      <Toast {...toastProps} />
    </div>
  );
}
