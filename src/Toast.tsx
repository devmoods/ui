import * as React from 'react';

import { Alert, type AlertProps } from './Alert';
import { Stack } from './Layout';
import { useTokens } from './theme';
import { useTimeout } from './useTimeout';
import { createNamedContext } from './utils';

interface ToastOptions {
  title: React.ReactNode;
  description: React.ReactNode;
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

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(reducer, []);

  const addToast = React.useCallback((toast: ToastOptions) => {
    dispatch({ type: 'ADD', payload: toast });
  }, []);

  const removeToast = (toastId: number) => {
    dispatch({ type: 'REMOVE', payload: toastId });
  };

  return (
    <ToastContext.Provider value={addToast}>
      {children}

      <Stack
        spacing="s"
        style={{
          position: 'fixed',
          top: 0,
          zIndex: 'var(--z-index-9)',
          right: 0,
          left: 0,
          maxWidth: 500,
          margin: '40px auto',
        }}
      >
        {state.map((toast) => (
          <Toast
            key={toast._id}
            onClose={() => removeToast(toast._id)}
            {...toast}
          />
        ))}
      </Stack>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = React.useContext(ToastContext);
  if (context == null) {
    throw new Error();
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
  onClose,
}: ToastProps) {
  const tokens = useTokens();
  const initialDelay = duration ?? 10000;

  const [delay, setDelay] = React.useState<number | null>(initialDelay);

  useTimeout(onClose, delay);

  const onMouseOver = () => {
    setDelay(null);
  };

  const onMouseLeave = () => {
    setDelay(initialDelay);
  };

  return (
    <div
      style={{
        boxShadow: tokens.shadows.elevation1.valueOf(),
        borderRadius: tokens.borderRadius.s,
      }}
    >
      <Alert
        title={title}
        intent={intent || 'success'}
        onClose={onClose}
        onMouseOver={onMouseOver}
        onMouseLeave={onMouseLeave}
      >
        {description}
      </Alert>
    </div>
  );
}
