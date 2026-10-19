import { useId, useState } from 'react';

import { type AlertIntent } from './Alert';
import { Button } from './Button';
import { Label } from './Form';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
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

function UndoList() {
  const toast = useToast();
  const [items, setItems] = useState(['Milk', 'Bread', 'Coffee', 'Apples']);

  const remove = (item: string) => {
    const index = items.indexOf(item);
    setItems((current) => current.filter((i) => i !== item));
    toast({
      title: 'Item removed',
      description: item,
      intent: 'none',
      action: {
        label: 'Undo',
        onClick: () =>
          setItems((current) => [
            ...current.slice(0, index),
            item,
            ...current.slice(index),
          ]),
      },
    });
  };

  return (
    <ListGroup style={{ maxWidth: 400 }}>
      {items.map((item) => (
        <ListGroupItem
          key={item}
          title={item}
          end={
            <Button variant="text" intent="danger" onClick={() => remove(item)}>
              Remove
            </Button>
          }
        />
      ))}
    </ListGroup>
  );
}

/**
 * Remove right away and offer to undo, instead of asking "Are you sure?"
 * first. The toast closes when the action is clicked.
 */
export function WithUndo() {
  return (
    <ToastProvider>
      <UndoList />
    </ToastProvider>
  );
}
