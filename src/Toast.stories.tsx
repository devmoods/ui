import * as React from 'react';

import { Button } from './Button';
import { ToastProvider, useToast } from './Toast';

function App() {
  const toast = useToast();
  return (
    <Button
      onClick={() =>
        toast({
          title: 'Toast',
          description: `Hello ${new Date()}`,
          duration: 9000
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
