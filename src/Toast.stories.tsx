import * as React from 'react';

import { type AlertIntent } from './Alert';
import { Button } from './Button';
import { ToastProvider, useToast } from './Toast';

const intents: AlertIntent[] = ['success', 'error', 'warning', 'info', 'none'];

function App() {
  const toast = useToast();
  return (
    <Button
      onClick={() =>
        toast({
          title: 'Toast',
          description: `Hello ${new Date()}`,
          duration: 2000,
          intent: intents[(Math.random() * intents.length) | 0],
        })
      }
    >
      Toast
    </Button>
  );
}

export function Basic() {
  return (
    <ToastProvider>
      <App />
    </ToastProvider>
  );
}
