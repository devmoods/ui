import styles from './Toast.module.scss';

import {
  type ReactNode,
  useReducer,
  useCallback,
  useEffect,
  useState,
  use,
  useRef,
} from 'react';

import { Alert, type AlertProps } from './Alert';
import { Button } from './Button';
import { useTokens } from './theme';
import { useSwipeToClose } from './useSwipeToClose';
import { useTimeout } from './useTimeout';
import { createNamedContext } from './utils';

export interface ToastAction {
  label: ReactNode;
  onClick: () => void;
}

interface ToastOptions {
  title: ReactNode;
  description: ReactNode;
  /**
   * How long the toast shows, in ms. Default 10000. `Infinity` keeps it
   * until the user closes it.
   */
  duration?: number;
  intent?: AlertProps['intent'];
  /** A button in the toast, like "Undo". The toast closes when it is clicked. */
  action?: ToastAction;
}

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

export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, []);
  const [heights, setHeights] = useState<Record<number, number>>({});

  const nextId = useRef(0);

  const addToast = useCallback((toast: ToastOptions) => {
    nextId.current += 1;
    dispatch({ type: 'ADD', payload: { ...toast, _id: nextId.current } });
  }, []);

  const removeToast = (toastId: number) => {
    dispatch({ type: 'REMOVE', payload: toastId });
    setHeights((prev) => {
      const next = { ...prev };
      delete next[toastId];
      return next;
    });
  };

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

      {/* A live region that is always there, so screen readers read the
          toasts that are added to it. Errors and warnings use role="alert"
          on the toast itself, which interrupts. */}
      <div
        aria-live="polite"
        aria-relevant="additions text"
        style={{
          position: 'fixed',
          top: 0,
          zIndex: 'var(--z-index-9)',
          right: 16,
          left: 16,
          maxWidth: 500,
          margin: '40px auto',
          pointerEvents: 'none',
        }}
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
              pointerEvents: 'all',
            }}
          >
            {/* The toast first, so extra fields on it can not replace the
                provider's own props. */}
            <ToastWithRef
              {...toast}
              onClose={() => removeToast(toast._id)}
              toastId={toast._id}
              onHeight={handleToastHeight}
            />
          </div>
        ))}
      </div>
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
    isPaused ? null : (duration ?? 10000),
  );

  const handleTransitionEnd = () => {
    if (isExiting) {
      onClose();
    }
  };

  // Swipe sideways or up to dismiss. It is on its own element, as the swipe
  // resets inline styles that the fade out below relies on.
  const swipeRef = useRef<HTMLDivElement>(null);
  const swipe = useSwipeToClose({
    enabled: !isExiting,
    onClose,
    panelRef: swipeRef,
    overlayRef: swipeRef,
    directions: ['left', 'right', 'up'],
  });

  return (
    <div
      style={{
        opacity: isExiting ? 0 : 1,
        transition: 'opacity 200ms ease-out',
      }}
      onTransitionEnd={handleTransitionEnd}
    >
      <div
        ref={swipeRef}
        style={{
          // The shadow is here and not on the fading element, so a border
          // drawn with it moves with the finger.
          boxShadow: tokens.shadows.elevation1.valueOf(),
          borderRadius: tokens.borderRadius.s,
          touchAction: 'none',
          transition: 'transform 200ms ease-out, opacity 200ms ease-out',
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setHasFocus(true)}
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
                  action.onClick();
                  setIsExiting(true);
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
