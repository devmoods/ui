import { useId } from 'react';

import { type AlertIntent } from './Alert';
import { Button } from './Button';
import { Label } from './Form';
import { Stack } from './Layout';
import { Slider, useSliderState } from './Slider';
import { ToastProvider, useToast } from './Toast';

const intents: AlertIntent[] = ['success', 'error', 'warning', 'info', 'none'];

function App() {
  const toast = useToast();
  const sliderId = useId();
  const slider = useSliderState(2000);
  return (
    <Stack>
      <div>
        <Label htmlFor={sliderId}>Duration ({slider.value} ms)</Label>
        <Slider id={sliderId} {...slider} step={100} max={10000} />
      </div>

      <Button
        onClick={() =>
          toast({
            title: 'Toast',
            description: `Hello ${new Date()}`,
            duration: slider.value,
            intent: intents[(Math.random() * intents.length) | 0],
          })
        }
      >
        Toast
      </Button>
    </Stack>
  );
}

export function Basic() {
  return (
    <ToastProvider>
      <App />
    </ToastProvider>
  );
}
