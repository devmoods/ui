import { type ReactNode, useReducer, useCallback, useState, use, memo } from 'react';

import { Alert, type AlertProps } from './Alert';
import { useTokens } from './theme';
import { useTimeout } from './useTimeout';
import { createNamedContext } from './utils';

interface ToastOptions {
  title: ReactNode;
  description: ReactNode;
  duration?: number;
  intent?: AlertProps['intent'];
}

type ToastContextValue = (toast: ToastOptions) => void;

const ToastContext = createNamedContext<ToastContextValue | null>(
  'ToastContext',
  null,
);

type ToastActions =
  | { type: 'ADD'; payload: ToastOptions }
  | { type: 'REMOVE'; payload: number };

function reducer(
  state: (ToastOptions & { _id: number })[],
  action: ToastActions,
) {
  switch (action.type) {
    case 'ADD': {
      return [...state, { _id: Date.now(), ...action.payload }].slice(-5);
    }
    case 'REMOVE': {
      return state.filter((toast) => toast._id !== action.payload);
    }
    default:
      return state;
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, []);
  const [heights, setHeights] = useState<Record<number, number>>({});

  const addToast = useCallback((toast: ToastOptions) => {
    dispatch({ type: 'ADD', payload: toast });
  }, []);

  const removeToast = useCallback((toastId: number) => {
    dispatch({ type: 'REMOVE', payload: toastId });
    setHeights((prev) => {
      const next = { ...prev };
      delete next[toastId];
      return next;
    });
  }, []);

  const getOffsetY = useCallback(
    (index: number) => {
      let offset = 0;
      for (let i = 0; i < index; i++) {
        const toastId = state[i]._id;
        offset += (heights[toastId] || 0) + 8; // 8px gap between toasts
      }
      return offset;
    },
    [state, heights],
  );

  const handleToastHeight = useCallback((toastId: number, height: number) => {
    setHeights((prev) => ({
      ...prev,
      [toastId]: height,
    }));
  }, []);

  return (
    <ToastContext.Provider value={addToast}>
      {children}

      <div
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
            <ToastWithRef
              onClose={() => removeToast(toast._id)}
              onHeight={(height) => handleToastHeight(toast._id, height)}
              {...toast}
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
    throw new Error();
  }
  return context;
}

export interface ToastProps extends ToastOptions {
  onClose: () => void;
}

export const Toast = memo(function Toast({
  title,
  description,
  intent,
  duration,
  onClose,
}: ToastProps) {
  const tokens = useTokens();
  const initialDelay = duration ?? 10000;
  const [isExiting, setIsExiting] = useState(false);
  const [delay, setDelay] = useState<number | null>(initialDelay);

  useTimeout(() => {
    setIsExiting(true);
  }, delay);

  const handleTransitionEnd = useCallback(() => {
    if (isExiting) {
      onClose();
    }
  }, [isExiting, onClose]);

  const onMouseOver = useCallback(() => {
    setDelay(null);
  }, []);

  const onMouseLeave = useCallback(() => {
    setDelay(initialDelay);
  }, [initialDelay]);

  const handleClose = useCallback(() => {
    setIsExiting(true);
  }, []);

  return (
    <div
      style={{
        boxShadow: tokens.shadows.elevation1.valueOf(),
        borderRadius: tokens.borderRadius.s,
        opacity: isExiting ? 0 : 1,
        transition: 'opacity 200ms ease-out',
      }}
      onTransitionEnd={handleTransitionEnd}
    >
      <Alert
        title={title}
        intent={intent || 'success'}
        onClose={handleClose}
        onMouseOver={onMouseOver}
        onMouseLeave={onMouseLeave}
      >
        {description}
      </Alert>
    </div>
  );
});

// New wrapper component to measure height
function ToastWithRef({
  onHeight,
  ...toastProps
}: ToastProps & { onHeight: (height: number) => void }) {
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) {
        // Use requestAnimationFrame to avoid measuring during render
        requestAnimationFrame(() => {
          const height = node.getBoundingClientRect().height;
          onHeight(height);
        });
      }
    },
    [onHeight],
  );

  return (
    <div ref={ref}>
      <Toast {...toastProps} />
    </div>
  );
}
